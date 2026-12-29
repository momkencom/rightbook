import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  accounts, auditEvents, companies, customers, items, organizationMembers, taxCodes, vendors,
} from "@/db/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function assertMember(tx: Transaction, companyId: string, actorUserId: string) {
  const [company] = await tx.select({ id: companies.id, organizationId: companies.organizationId })
    .from(companies).where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await tx.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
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
    await assertMember(tx, input.companyId, input.actorUserId);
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
    await assertMember(tx, input.companyId, input.actorUserId);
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
    await assertMember(tx, input.companyId, input.actorUserId);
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
    await assertMember(tx, input.companyId, input.actorUserId);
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

export async function listMasterData(input: { companyId: string; actorUserId: string }) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId));
  const [customerRows, vendorRows, itemRows, taxRows, accountRows] = await Promise.all([
    db.select().from(customers).where(eq(customers.companyId, input.companyId)),
    db.select().from(vendors).where(eq(vendors.companyId, input.companyId)),
    db.select().from(items).where(eq(items.companyId, input.companyId)),
    db.select().from(taxCodes).where(eq(taxCodes.companyId, input.companyId)),
    db.select().from(accounts).where(eq(accounts.companyId, input.companyId)),
  ]);
  return { customers: customerRows, vendors: vendorRows, items: itemRows, taxCodes: taxRows, accounts: accountRows };
}
