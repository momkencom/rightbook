import { getMasterDataArchiveAction } from "./archive-state";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { assertCompanyPermission, type Permission } from "@/lib/auth/permissions";
import {
  accounts, auditEvents, customers, items, taxCodes, vendors,
} from "@/db/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function assertMember(tx: Transaction, companyId: string, actorUserId: string, permission: Permission) {
  await assertCompanyPermission(tx, companyId, actorUserId, permission);
}

async function validateAccountRoles(tx: Transaction, companyId: string, roles: Array<{ id: string; type: string }>) {
  const expected = new Map<string, string>();
  for (const role of roles) {
    const existing = expected.get(role.id);
    if (existing && existing !== role.type) throw new Error("One ledger account cannot be assigned incompatible roles.");
    expected.set(role.id, role.type);
  }
  if (!expected.size) return;
  const found = await tx.select({ id: accounts.id, type: accounts.type }).from(accounts).where(and(
    eq(accounts.companyId, companyId), inArray(accounts.id, [...expected.keys()])));
  if (found.length !== expected.size) throw new Error("Every selected ledger account must belong to this company.");
  for (const account of found) {
    if (account.type !== expected.get(account.id)) throw new Error("Ledger account " + account.id + " must have type " + expected.get(account.id) + ".");
  }
}

export async function createCustomer(input: {
  companyId: string; actorUserId: string; code: string; displayName: string;
  currency: string; email?: string; phone?: string; taxNumber?: string;
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    if (!input.displayName.trim() || !input.code.trim() || !/^[A-Za-z]{3}$/.test(input.currency)) throw new Error("Customer name, code and three-letter currency are required.");
    const [customer] = await tx.insert(customers).values({
      companyId: input.companyId, code: input.code.trim(), displayName: input.displayName.trim(),
      currency: input.currency.toUpperCase(), email: input.email, phone: input.phone, taxNumber: input.taxNumber, status: "active",
    }).returning({ id: customers.id, code: customers.code, displayName: customers.displayName, currency: customers.currency });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "customer",
      entityId: customer.id, action: "created", details: { code: customer.code, displayName: customer.displayName },
    });
    return customer;
  });
}

export async function createVendor(input: {
  companyId: string; actorUserId: string; code: string; displayName: string;
  currency: string; email?: string; phone?: string; taxNumber?: string;
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    if (!input.displayName.trim() || !input.code.trim() || !/^[A-Za-z]{3}$/.test(input.currency)) throw new Error("Vendor name, code and three-letter currency are required.");
    const [vendor] = await tx.insert(vendors).values({
      companyId: input.companyId, code: input.code.trim(), displayName: input.displayName.trim(),
      currency: input.currency.toUpperCase(), email: input.email, phone: input.phone, taxNumber: input.taxNumber, status: "active",
    }).returning({ id: vendors.id, code: vendors.code, displayName: vendors.displayName, currency: vendors.currency });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "vendor",
      entityId: vendor.id, action: "created", details: { code: vendor.code, displayName: vendor.displayName },
    });
    return vendor;
  });
}

export async function createItem(input: {
  companyId: string; actorUserId: string; sku: string; name: string; description?: string;
  kind: "product" | "service"; unit: string; salesPrice: string; purchasePrice: string;
  incomeAccountId: string; expenseAccountId: string;
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    await validateAccountRoles(tx, input.companyId, [
      { id: input.incomeAccountId, type: "income" }, { id: input.expenseAccountId, type: "expense" },
    ]);
    if (!input.sku.trim() || !input.name.trim() || !input.unit.trim()) throw new Error("Item SKU, name and unit are required.");
    const [item] = await tx.insert(items).values({
      companyId: input.companyId, sku: input.sku.trim(), name: input.name.trim(),
      description: input.description, kind: input.kind, unit: input.unit.trim(),
      salesPrice: input.salesPrice, purchasePrice: input.purchasePrice,
      incomeAccountId: input.incomeAccountId, expenseAccountId: input.expenseAccountId, active: true,
    }).returning({ id: items.id, sku: items.sku, name: items.name, kind: items.kind });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "item",
      entityId: item.id, action: "created", details: { sku: item.sku, name: item.name, kind: item.kind },
    });
    return item;
  });
}

export async function createTaxCode(input: {
  companyId: string; actorUserId: string; code: string; name: string; rate: string;
  appliesTo: "sales" | "purchase" | "both"; liabilityAccountId?: string; recoverableAccountId?: string;
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    if (!input.code.trim() || !input.name.trim()) throw new Error("Tax code and name are required.");
    const roles: Array<{ id: string; type: string }> = [];
    if (input.appliesTo !== "purchase") {
      if (!input.liabilityAccountId) throw new Error("Sales tax requires an output-tax liability account.");
      roles.push({ id: input.liabilityAccountId, type: "liability" });
    }
    if (input.appliesTo !== "sales") {
      if (!input.recoverableAccountId) throw new Error("Purchase tax requires a recoverable-tax asset account.");
      roles.push({ id: input.recoverableAccountId, type: "asset" });
    }
    await validateAccountRoles(tx, input.companyId, roles);
    const [taxCode] = await tx.insert(taxCodes).values({
      companyId: input.companyId, code: input.code.trim(), name: input.name.trim(),
      rate: input.rate, appliesTo: input.appliesTo,
      liabilityAccountId: input.liabilityAccountId, recoverableAccountId: input.recoverableAccountId, active: true,
    }).returning({ id: taxCodes.id, code: taxCodes.code, name: taxCodes.name, rate: taxCodes.rate, appliesTo: taxCodes.appliesTo });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "tax_code",
      entityId: taxCode.id, action: "created", details: { code: taxCode.code, rate: taxCode.rate, appliesTo: taxCode.appliesTo },
    });
    return taxCode;
  });
}


type MasterDataEditInput = { companyId: string; actorUserId: string; recordId: string };

export async function updateCustomer(input: MasterDataEditInput & {
  changes: { displayName?: string; email?: string | null; phone?: string | null; taxNumber?: string | null };
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    const [record] = await tx.update(customers).set({
      ...(input.changes.displayName !== undefined ? { displayName: input.changes.displayName.trim() } : {}),
      ...(input.changes.email !== undefined ? { email: input.changes.email } : {}),
      ...(input.changes.phone !== undefined ? { phone: input.changes.phone } : {}),
      ...(input.changes.taxNumber !== undefined ? { taxNumber: input.changes.taxNumber } : {}),
      updatedAt: new Date(),
    }).where(and(eq(customers.id, input.recordId), eq(customers.companyId, input.companyId)))
      .returning({ id: customers.id, code: customers.code, displayName: customers.displayName, email: customers.email, phone: customers.phone, taxNumber: customers.taxNumber, currency: customers.currency });
    if (!record) throw new Error("Customer not found in this company.");
    await tx.insert(auditEvents).values({ companyId: input.companyId, actorUserId: input.actorUserId, entityType: "customer", entityId: record.id, action: "updated", details: { changedFields: Object.keys(input.changes) } });
    return record;
  });
}

export async function updateVendor(input: MasterDataEditInput & {
  changes: { displayName?: string; email?: string | null; phone?: string | null; taxNumber?: string | null };
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    const [record] = await tx.update(vendors).set({
      ...(input.changes.displayName !== undefined ? { displayName: input.changes.displayName.trim() } : {}),
      ...(input.changes.email !== undefined ? { email: input.changes.email } : {}),
      ...(input.changes.phone !== undefined ? { phone: input.changes.phone } : {}),
      ...(input.changes.taxNumber !== undefined ? { taxNumber: input.changes.taxNumber } : {}),
      updatedAt: new Date(),
    }).where(and(eq(vendors.id, input.recordId), eq(vendors.companyId, input.companyId)))
      .returning({ id: vendors.id, code: vendors.code, displayName: vendors.displayName, email: vendors.email, phone: vendors.phone, taxNumber: vendors.taxNumber, currency: vendors.currency });
    if (!record) throw new Error("Vendor not found in this company.");
    await tx.insert(auditEvents).values({ companyId: input.companyId, actorUserId: input.actorUserId, entityType: "vendor", entityId: record.id, action: "updated", details: { changedFields: Object.keys(input.changes) } });
    return record;
  });
}

export async function updateItem(input: MasterDataEditInput & {
  changes: { name?: string; description?: string | null; unit?: string; salesPrice?: string; purchasePrice?: string };
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    const [record] = await tx.update(items).set({
      ...(input.changes.name !== undefined ? { name: input.changes.name.trim() } : {}),
      ...(input.changes.description !== undefined ? { description: input.changes.description } : {}),
      ...(input.changes.unit !== undefined ? { unit: input.changes.unit.trim() } : {}),
      ...(input.changes.salesPrice !== undefined ? { salesPrice: input.changes.salesPrice } : {}),
      ...(input.changes.purchasePrice !== undefined ? { purchasePrice: input.changes.purchasePrice } : {}),
      updatedAt: new Date(),
    }).where(and(eq(items.id, input.recordId), eq(items.companyId, input.companyId)))
      .returning({ id: items.id, sku: items.sku, name: items.name, description: items.description, unit: items.unit, salesPrice: items.salesPrice, purchasePrice: items.purchasePrice });
    if (!record) throw new Error("Item not found in this company.");
    await tx.insert(auditEvents).values({ companyId: input.companyId, actorUserId: input.actorUserId, entityType: "item", entityId: record.id, action: "updated", details: { changedFields: Object.keys(input.changes) } });
    return record;
  });
}

export async function updateTaxCode(input: MasterDataEditInput & {
  changes: { name?: string; rate?: string };
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    const [record] = await tx.update(taxCodes).set({
      ...(input.changes.name !== undefined ? { name: input.changes.name.trim() } : {}),
      ...(input.changes.rate !== undefined ? { rate: input.changes.rate } : {}),
    }).where(and(eq(taxCodes.id, input.recordId), eq(taxCodes.companyId, input.companyId)))
      .returning({ id: taxCodes.id, code: taxCodes.code, name: taxCodes.name, rate: taxCodes.rate, appliesTo: taxCodes.appliesTo });
    if (!record) throw new Error("Tax code not found in this company.");
    await tx.insert(auditEvents).values({ companyId: input.companyId, actorUserId: input.actorUserId, entityType: "tax_code", entityId: record.id, action: "updated", details: { changedFields: Object.keys(input.changes) } });
    return record;
  });
}

export async function listMasterData(input: { companyId: string; actorUserId: string }) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId, "master_data.read"));
  const [customerRows, vendorRows, itemRows, taxRows, accountRows] = await Promise.all([
    db.select().from(customers).where(eq(customers.companyId, input.companyId)),
    db.select().from(vendors).where(eq(vendors.companyId, input.companyId)),
    db.select().from(items).where(eq(items.companyId, input.companyId)),
    db.select().from(taxCodes).where(eq(taxCodes.companyId, input.companyId)),
    db.select().from(accounts).where(eq(accounts.companyId, input.companyId)),
  ]);
  return { customers: customerRows, vendors: vendorRows, items: itemRows, taxCodes: taxRows, accounts: accountRows };
}


type MasterDataArchiveInput = { companyId: string; actorUserId: string; recordId: string; active: boolean };

export async function setCustomerActive(input: MasterDataArchiveInput) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    const [record] = await tx.update(customers).set({ status: input.active ? "active" : "inactive", updatedAt: new Date() })
      .where(and(eq(customers.id, input.recordId), eq(customers.companyId, input.companyId)))
      .returning({ id: customers.id, code: customers.code, displayName: customers.displayName, status: customers.status });
    if (!record) throw new Error("Customer not found in this company.");
    await tx.insert(auditEvents).values({ companyId: input.companyId, actorUserId: input.actorUserId, entityType: "customer", entityId: record.id, action: getMasterDataArchiveAction(input.active), details: { code: record.code } });
    return record;
  });
}

export async function setVendorActive(input: MasterDataArchiveInput) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    const [record] = await tx.update(vendors).set({ status: input.active ? "active" : "inactive", updatedAt: new Date() })
      .where(and(eq(vendors.id, input.recordId), eq(vendors.companyId, input.companyId)))
      .returning({ id: vendors.id, code: vendors.code, displayName: vendors.displayName, status: vendors.status });
    if (!record) throw new Error("Vendor not found in this company.");
    await tx.insert(auditEvents).values({ companyId: input.companyId, actorUserId: input.actorUserId, entityType: "vendor", entityId: record.id, action: input.active ? "reactivated" : "archived", details: { code: record.code } });
    return record;
  });
}

export async function setItemActive(input: MasterDataArchiveInput) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    const [record] = await tx.update(items).set({ active: input.active })
      .where(and(eq(items.id, input.recordId), eq(items.companyId, input.companyId)))
      .returning({ id: items.id, sku: items.sku, name: items.name, active: items.active });
    if (!record) throw new Error("Item not found in this company.");
    await tx.insert(auditEvents).values({ companyId: input.companyId, actorUserId: input.actorUserId, entityType: "item", entityId: record.id, action: input.active ? "reactivated" : "archived", details: { sku: record.sku } });
    return record;
  });
}

export async function setTaxCodeActive(input: MasterDataArchiveInput) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId, "master_data.write");
    const [record] = await tx.update(taxCodes).set({ active: input.active })
      .where(and(eq(taxCodes.id, input.recordId), eq(taxCodes.companyId, input.companyId)))
      .returning({ id: taxCodes.id, code: taxCodes.code, name: taxCodes.name, active: taxCodes.active });
    if (!record) throw new Error("Tax code not found in this company.");
    await tx.insert(auditEvents).values({ companyId: input.companyId, actorUserId: input.actorUserId, entityType: "tax_code", entityId: record.id, action: input.active ? "reactivated" : "archived", details: { code: record.code } });
    return record;
  });
}
