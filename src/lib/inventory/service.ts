import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  auditEvents, companies, inventoryBalances, inventoryMovements, items,
  organizationMembers, warehouses,
} from "@/db/schema";
import { applyInventoryMovement, type InventoryBalance } from "./valuation";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function assertMember(tx: Transaction, companyId: string, actorUserId: string) {
  const [company] = await tx.select({ organizationId: companies.organizationId }).from(companies)
    .where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await tx.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
}

function validDate(value: Date | string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Inventory movement date must be valid.");
  return date;
}

export async function createWarehouse(input: {
  companyId: string; actorUserId: string; code: string; name: string;
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId);
    if (!input.code.trim() || !input.name.trim()) throw new Error("Warehouse code and name are required.");
    const [warehouse] = await tx.insert(warehouses).values({
      companyId: input.companyId, code: input.code.trim(), name: input.name.trim(), active: true,
    }).returning({ id: warehouses.id, code: warehouses.code, name: warehouses.name });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId,
      entityType: "warehouse", entityId: warehouse.id, action: "created",
      details: { code: warehouse.code, name: warehouse.name },
    });
    return warehouse;
  });
}

async function recordMovement(input: {
  companyId: string; actorUserId: string; itemId: string; warehouseId: string;
  movementDate: Date | string; quantity: string; direction: "in" | "out";
  unitCost?: string; referenceType?: string; referenceId?: string; notes?: string;
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId);
    const [warehouse] = await tx.select({ id: warehouses.id }).from(warehouses).where(and(
      eq(warehouses.id, input.warehouseId), eq(warehouses.companyId, input.companyId), eq(warehouses.active, true),
    )).for("update");
    if (!warehouse) throw new Error("Active warehouse not found for this company.");
    const [item] = await tx.select({ id: items.id, kind: items.kind, active: items.active }).from(items).where(and(
      eq(items.id, input.itemId), eq(items.companyId, input.companyId), eq(items.active, true),
    ));
    if (!item || item.kind !== "product") throw new Error("Inventory movements require an active product item.");
    const [existing] = await tx.select().from(inventoryBalances).where(and(
      eq(inventoryBalances.companyId, input.companyId), eq(inventoryBalances.itemId, input.itemId),
      eq(inventoryBalances.warehouseId, input.warehouseId),
    )).for("update");
    const current: InventoryBalance = existing ? {
      quantityOnHand: existing.quantityOnHand,
      averageUnitCost: existing.averageUnitCost,
      inventoryValue: existing.inventoryValue,
    } : { quantityOnHand: "0.0000", averageUnitCost: "0.0000", inventoryValue: "0.0000" };
    if (input.direction === "in" && input.unitCost === undefined) throw new Error("A unit cost is required for inventory receipts.");
    const result = applyInventoryMovement(current, input.direction === "in" ? {
      direction: "in", quantity: input.quantity, unitCost: input.unitCost!,
    } : { direction: "out", quantity: input.quantity });
    if (existing) {
      await tx.update(inventoryBalances).set({ ...result.balance, updatedAt: new Date() })
        .where(eq(inventoryBalances.id, existing.id));
    } else {
      await tx.insert(inventoryBalances).values({
        companyId: input.companyId, itemId: input.itemId, warehouseId: input.warehouseId, ...result.balance,
      });
    }
    const [movement] = await tx.insert(inventoryMovements).values({
      companyId: input.companyId, itemId: input.itemId, warehouseId: input.warehouseId,
      movementDate: validDate(input.movementDate),
      movementType: input.direction === "in" ? "receipt" : "issue",
      direction: input.direction, quantity: input.quantity,
      unitCost: result.movementUnitCost, totalCost: result.movementValue,
      referenceType: input.referenceType, referenceId: input.referenceId, notes: input.notes,
    }).returning({ id: inventoryMovements.id, movementType: inventoryMovements.movementType });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId,
      entityType: "inventory_movement", entityId: movement.id, action: movement.movementType,
      details: {
        itemId: input.itemId, warehouseId: input.warehouseId, quantity: input.quantity,
        unitCost: result.movementUnitCost, totalCost: result.movementValue, balance: result.balance,
      },
    });
    return { ...movement, ...result };
  });
}

export function recordInventoryReceipt(input: {
  companyId: string; actorUserId: string; itemId: string; warehouseId: string;
  movementDate: Date | string; quantity: string; unitCost: string;
  referenceType?: string; referenceId?: string; notes?: string;
}) {
  return recordMovement({ ...input, direction: "in" });
}

export function recordInventoryIssue(input: {
  companyId: string; actorUserId: string; itemId: string; warehouseId: string;
  movementDate: Date | string; quantity: string;
  referenceType?: string; referenceId?: string; notes?: string;
}) {
  return recordMovement({ ...input, direction: "out" });
}

export async function getInventoryBalances(input: {
  companyId: string; actorUserId: string; warehouseId?: string;
}) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId));
  const conditions = [eq(inventoryBalances.companyId, input.companyId)];
  if (input.warehouseId) conditions.push(eq(inventoryBalances.warehouseId, input.warehouseId));
  return db.select({
    itemId: inventoryBalances.itemId, itemName: items.name, sku: items.sku,
    warehouseId: inventoryBalances.warehouseId, warehouseName: warehouses.name,
    quantityOnHand: inventoryBalances.quantityOnHand,
    averageUnitCost: inventoryBalances.averageUnitCost,
    inventoryValue: inventoryBalances.inventoryValue,
  }).from(inventoryBalances)
    .innerJoin(items, and(eq(items.id, inventoryBalances.itemId), eq(items.companyId, inventoryBalances.companyId)))
    .innerJoin(warehouses, and(eq(warehouses.id, inventoryBalances.warehouseId), eq(warehouses.companyId, inventoryBalances.companyId)))
    .where(and(...conditions));
}

export async function listWarehouses(input: { companyId: string; actorUserId: string }) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId));
  return db.select({
    id: warehouses.id, code: warehouses.code, name: warehouses.name, active: warehouses.active,
  }).from(warehouses).where(eq(warehouses.companyId, input.companyId)).orderBy(warehouses.name);
}
