import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  accounts, companies, customers, items, organizationMembers, taxCodes, vendors,
} from "@/db/schema";

async function assertMember(companyId: string, actorUserId: string) {
  const [company] = await db.select({ id: companies.id, organizationId: companies.organizationId })
    .from(companies).where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await db.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
}

async function validateAccountRoles(companyId: string, roles: Array<{ id: string; type: string }>) {
  const unique = [...new Map(roles.map((role) => [role.id, role])).values()];
  if (!unique.length) return;
  const found = await db.select({ id: accounts.id, type: accounts.type }).from(accounts).where(and(
    eq(accounts.companyId, companyId), inArray(accounts.id, unique.map((role) => role.id))));
  if (found.length !== unique.length) throw new Error("Every selected ledger account must belong to this company.");
  for (const role of unique) {
    const account = found.find((entry) => entry.id === role.id);
    if (!account || account.type !== role.type) throw new Error("Ledger account " + role.id + " must have type " + role.type + ".");
  }
}

export async function createCustomer(input: {
  companyId: string; actorUserId: string; code: string; displayName: string;
  currency: string; email?: string; phone?: string; taxNumber?: string;
}) {
  await assertMember(input.companyId, input.actorUserId);
  if (!input.displayName.trim() || !input.code.trim() || !/^[A-Za-z]{3}$/.test(input.currency)) throw new Error("Customer name, code and three-letter currency are required.");
  const [customer] = await db.insert(customers).values({
    companyId: input.companyId, code: input.code.trim(), displayName: input.displayName.trim(),
    currency: input.currency.toUpperCase(), email: input.email, phone: input.phone, taxNumber: input.taxNumber, status: "active",
  }).returning({ id: customers.id, code: customers.code, displayName: customers.displayName, currency: customers.currency });
  return customer;
}

export async function createVendor(input: {
  companyId: string; actorUserId: string; code: string; displayName: string;
  currency: string; email?: string; phone?: string; taxNumber?: string;
}) {
  await assertMember(input.companyId, input.actorUserId);
  if (!input.displayName.trim() || !input.code.trim() || !/^[A-Za-z]{3}$/.test(input.currency)) throw new Error("Vendor name, code and three-letter currency are required.");
  const [vendor] = await db.insert(vendors).values({
    companyId: input.companyId, code: input.code.trim(), displayName: input.displayName.trim(),
    currency: input.currency.toUpperCase(), email: input.email, phone: input.phone, taxNumber: input.taxNumber, status: "active",
  }).returning({ id: vendors.id, code: vendors.code, displayName: vendors.displayName, currency: vendors.currency });
  return vendor;
}

export async function createItem(input: {
  companyId: string; actorUserId: string; sku: string; name: string; description?: string;
  kind: "product" | "service"; unit: string; salesPrice: string; purchasePrice: string;
  incomeAccountId: string; expenseAccountId: string;
}) {
  await assertMember(input.companyId, input.actorUserId);
  await validateAccountRoles(input.companyId, [
    { id: input.incomeAccountId, type: "income" }, { id: input.expenseAccountId, type: "expense" },
  ]);
  if (!input.sku.trim() || !input.name.trim() || !input.unit.trim()) throw new Error("Item SKU, name and unit are required.");
  const [item] = await db.insert(items).values({
    companyId: input.companyId, sku: input.sku.trim(), name: input.name.trim(),
    description: input.description, kind: input.kind, unit: input.unit.trim(),
    salesPrice: input.salesPrice, purchasePrice: input.purchasePrice,
    incomeAccountId: input.incomeAccountId, expenseAccountId: input.expenseAccountId, active: true,
  }).returning({ id: items.id, sku: items.sku, name: items.name, kind: items.kind });
  return item;
}

export async function createTaxCode(input: {
  companyId: string; actorUserId: string; code: string; name: string; rate: string;
  appliesTo: "sales" | "purchase" | "both"; liabilityAccountId?: string; recoverableAccountId?: string;
}) {
  await assertMember(input.companyId, input.actorUserId);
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
  await validateAccountRoles(input.companyId, roles);
  const [taxCode] = await db.insert(taxCodes).values({
    companyId: input.companyId, code: input.code.trim(), name: input.name.trim(),
    rate: input.rate, appliesTo: input.appliesTo,
    liabilityAccountId: input.liabilityAccountId, recoverableAccountId: input.recoverableAccountId, active: true,
  }).returning({ id: taxCodes.id, code: taxCodes.code, name: taxCodes.name, rate: taxCodes.rate, appliesTo: taxCodes.appliesTo });
  return taxCode;
}

export async function listMasterData(input: { companyId: string; actorUserId: string }) {
  await assertMember(input.companyId, input.actorUserId);
  const [customerRows, vendorRows, itemRows, taxRows, accountRows] = await Promise.all([
    db.select().from(customers).where(eq(customers.companyId, input.companyId)),
    db.select().from(vendors).where(eq(vendors.companyId, input.companyId)),
    db.select().from(items).where(eq(items.companyId, input.companyId)),
    db.select().from(taxCodes).where(eq(taxCodes.companyId, input.companyId)),
    db.select().from(accounts).where(eq(accounts.companyId, input.companyId)),
  ]);
  return { customers: customerRows, vendors: vendorRows, items: itemRows, taxCodes: taxRows, accounts: accountRows };
}
