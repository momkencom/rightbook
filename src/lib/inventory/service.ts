import { and, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { assertCompanyPermission, type Permission } from "@/lib/auth/permissions";
import {
  auditEvents, inventoryBalances, inventoryMovements, items, warehouses,
} from "@/db/schema";
import { applyInventoryMovement, reconcileInventoryCount, transferInventory, type InventoryBalance } from "./valuation";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function assertMember(tx: Transaction, companyId: string, actorUserId: string, permission: Permission) {
  await assertCompanyPermission(tx, companyId, actorUserId, permission);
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
    await assertMember(tx, input.companyId, input.actorUserId, "inventory.write");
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
    await assertMember(tx, input.companyId, input.actorUserId, "inventory.write");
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


export async function transferInventoryBetweenWarehouses(input: {
  companyId: string; actorUserId: string; itemId: string;
  sourceWarehouseId: string; destinationWarehouseId: string;
  movementDate: Date | string; quantity: string; notes?: string;
}) {
  if (input.sourceWarehouseId === input.destinationWarehouseId) {
    throw new Error("Source and destination warehouses must be different.");
  }
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "inventory.write");
    const warehouseIds = [input.sourceWarehouseId, input.destinationWarehouseId].sort();
    const lockedWarehouses = await tx.select({ id: warehouses.id }).from(warehouses).where(and(
      eq(warehouses.companyId, input.companyId), inArray(warehouses.id, warehouseIds),
      eq(warehouses.active, true),
    )).orderBy(warehouses.id).for("update");
    if (lockedWarehouses.length !== 2) throw new Error("Both warehouses must be active and belong to this company.");
    const [item] = await tx.select({ id: items.id, kind: items.kind }).from(items).where(and(
      eq(items.id, input.itemId), eq(items.companyId, input.companyId), eq(items.active, true),
    ));
    if (!item || item.kind !== "product") throw new Error("Inventory transfers require an active product item.");
    const balances = await tx.select().from(inventoryBalances).where(and(
      eq(inventoryBalances.companyId, input.companyId), eq(inventoryBalances.itemId, input.itemId),
      inArray(inventoryBalances.warehouseId, warehouseIds),
    )).orderBy(inventoryBalances.warehouseId).for("update");
    const zero: InventoryBalance = { quantityOnHand: "0.0000", averageUnitCost: "0.0000", inventoryValue: "0.0000" };
    const sourceRow = balances.find((row) => row.warehouseId === input.sourceWarehouseId);
    const destinationRow = balances.find((row) => row.warehouseId === input.destinationWarehouseId);
    const result = transferInventory(sourceRow ?? zero, destinationRow ?? zero, input.quantity);
    for (const [row, warehouseId, balance] of [
      [sourceRow, input.sourceWarehouseId, result.source],
      [destinationRow, input.destinationWarehouseId, result.destination],
    ] as const) {
      if (row) {
        await tx.update(inventoryBalances).set({ ...balance, updatedAt: new Date() })
          .where(eq(inventoryBalances.id, row.id));
      } else {
        await tx.insert(inventoryBalances).values({
          companyId: input.companyId, itemId: input.itemId, warehouseId, ...balance,
        });
      }
    }
    const transferId = randomUUID();
    const date = validDate(input.movementDate);
    const movementRows = await tx.insert(inventoryMovements).values([
      {
        companyId: input.companyId, itemId: input.itemId, warehouseId: input.sourceWarehouseId,
        movementDate: date, movementType: "adjustment", direction: "out", quantity: input.quantity,
        unitCost: result.unitCost, totalCost: result.totalCost, referenceType: "inventory_transfer",
        referenceId: transferId, notes: input.notes,
      },
      {
        companyId: input.companyId, itemId: input.itemId, warehouseId: input.destinationWarehouseId,
        movementDate: date, movementType: "adjustment", direction: "in", quantity: input.quantity,
        unitCost: result.unitCost, totalCost: result.totalCost, referenceType: "inventory_transfer",
        referenceId: transferId, notes: input.notes,
      },
    ]).returning({ id: inventoryMovements.id });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId,
      entityType: "inventory_transfer", entityId: transferId, action: "transferred",
      details: {
        itemId: input.itemId, sourceWarehouseId: input.sourceWarehouseId,
        destinationWarehouseId: input.destinationWarehouseId, quantity: input.quantity,
        unitCost: result.unitCost, totalCost: result.totalCost,
        movementIds: movementRows.map((row) => row.id),
      },
    });
    return { id: transferId, movementIds: movementRows.map((row) => row.id), ...result };
  });
}


export async function recordInventoryCount(input: {
  companyId: string; actorUserId: string; itemId: string; warehouseId: string;
  countDate: Date | string; countedQuantity: string; unitCostWhenEmpty?: string; notes?: string;
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "inventory.write");
    const [warehouse] = await tx.select({ id: warehouses.id }).from(warehouses).where(and(
      eq(warehouses.id, input.warehouseId), eq(warehouses.companyId, input.companyId),
      eq(warehouses.active, true),
    )).for("update");
    if (!warehouse) throw new Error("Active warehouse not found for this company.");
    const [item] = await tx.select({ id: items.id, kind: items.kind }).from(items).where(and(
      eq(items.id, input.itemId), eq(items.companyId, input.companyId), eq(items.active, true),
    ));
    if (!item || item.kind !== "product") throw new Error("Stock counts require an active product item.");
    const [existing] = await tx.select().from(inventoryBalances).where(and(
      eq(inventoryBalances.companyId, input.companyId), eq(inventoryBalances.itemId, input.itemId),
      eq(inventoryBalances.warehouseId, input.warehouseId),
    )).for("update");
    const current: InventoryBalance = existing ? {
      quantityOnHand: existing.quantityOnHand,
      averageUnitCost: existing.averageUnitCost,
      inventoryValue: existing.inventoryValue,
    } : { quantityOnHand: "0.0000", averageUnitCost: "0.0000", inventoryValue: "0.0000" };
    const result = reconcileInventoryCount(current, input.countedQuantity, input.unitCostWhenEmpty);
    if (result.direction !== "none") {
      if (existing) {
        await tx.update(inventoryBalances).set({ ...result.balance, updatedAt: new Date() })
          .where(eq(inventoryBalances.id, existing.id));
      } else {
        await tx.insert(inventoryBalances).values({
          companyId: input.companyId, itemId: input.itemId, warehouseId: input.warehouseId,
          ...result.balance,
        });
      }
    }
    const countId = randomUUID();
    let movementId: string | undefined;
    if (result.direction !== "none") {
      const [movement] = await tx.insert(inventoryMovements).values({
        companyId: input.companyId, itemId: input.itemId, warehouseId: input.warehouseId,
        movementDate: validDate(input.countDate), movementType: "adjustment",
        direction: result.direction, quantity: result.deltaQuantity,
        unitCost: result.movementUnitCost, totalCost: result.movementValue,
        referenceType: "inventory_count", referenceId: countId, notes: input.notes,
      }).returning({ id: inventoryMovements.id });
      movementId = movement.id;
    }
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId,
      entityType: "inventory_count", entityId: countId,
      action: result.direction === "none" ? "counted_no_change" : "adjusted",
      details: {
        itemId: input.itemId, warehouseId: input.warehouseId,
        bookQuantity: current.quantityOnHand, countedQuantity: input.countedQuantity,
        adjustmentDirection: result.direction, adjustmentQuantity: result.deltaQuantity,
        adjustmentValue: result.movementValue, movementId, resultingBalance: result.balance,
        notes: input.notes,
      },
    });
    return { id: countId, movementId, bookQuantity: current.quantityOnHand, ...result };
  });
}

export async function getInventoryBalances(input: {
  companyId: string; actorUserId: string; warehouseId?: string;
}) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId, "inventory.read"));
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
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId, "inventory.read"));
  return db.select({
    id: warehouses.id, code: warehouses.code, name: warehouses.name, active: warehouses.active,
  }).from(warehouses).where(eq(warehouses.companyId, input.companyId)).orderBy(warehouses.name);
}
