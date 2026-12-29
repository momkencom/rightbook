import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, customers, organizationMembers, purchaseBills, salesInvoices, vendors } from "@/db/schema";

async function assertMember(companyId: string, actorUserId: string) {
  const [company] = await db.select({ organizationId: companies.organizationId }).from(companies)
    .where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await db.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
}

function pagination(limit?: number, offset?: number) {
  return {
    limit: Math.min(Math.max(limit ?? 50, 1), 100),
    offset: Math.max(offset ?? 0, 0),
  };
}

export async function listSalesInvoices(input: {
  companyId: string; actorUserId: string; status?: string; limit?: number; offset?: number;
}) {
  await assertMember(input.companyId, input.actorUserId);
  const page = pagination(input.limit, input.offset);
  const conditions = [eq(salesInvoices.companyId, input.companyId)];
  if (input.status) conditions.push(eq(salesInvoices.status, input.status));
  const rows = await db.select({
    id: salesInvoices.id, invoiceNumber: salesInvoices.invoiceNumber,
    customerId: salesInvoices.customerId, customerName: customers.displayName,
    issueDate: salesInvoices.issueDate, dueDate: salesInvoices.dueDate,
    currency: salesInvoices.currency, subtotal: salesInvoices.subtotal,
    taxTotal: salesInvoices.taxTotal, total: salesInvoices.total,
    amountPaid: salesInvoices.amountPaid, status: salesInvoices.status,
    journalEntryId: salesInvoices.journalEntryId,
  }).from(salesInvoices).innerJoin(customers, and(
    eq(customers.id, salesInvoices.customerId), eq(customers.companyId, salesInvoices.companyId),
  )).where(and(...conditions)).orderBy(desc(salesInvoices.issueDate), desc(salesInvoices.id))
    .limit(page.limit).offset(page.offset);
  return { rows, ...page };
}

export async function listPurchaseBills(input: {
  companyId: string; actorUserId: string; status?: string; limit?: number; offset?: number;
}) {
  await assertMember(input.companyId, input.actorUserId);
  const page = pagination(input.limit, input.offset);
  const conditions = [eq(purchaseBills.companyId, input.companyId)];
  if (input.status) conditions.push(eq(purchaseBills.status, input.status));
  const rows = await db.select({
    id: purchaseBills.id, billNumber: purchaseBills.billNumber,
    vendorId: purchaseBills.vendorId, vendorName: vendors.displayName,
    issueDate: purchaseBills.issueDate, dueDate: purchaseBills.dueDate,
    currency: purchaseBills.currency, subtotal: purchaseBills.subtotal,
    taxTotal: purchaseBills.taxTotal, total: purchaseBills.total,
    amountPaid: purchaseBills.amountPaid, status: purchaseBills.status,
    journalEntryId: purchaseBills.journalEntryId,
  }).from(purchaseBills).innerJoin(vendors, and(
    eq(vendors.id, purchaseBills.vendorId), eq(vendors.companyId, purchaseBills.companyId),
  )).where(and(...conditions)).orderBy(desc(purchaseBills.issueDate), desc(purchaseBills.id))
    .limit(page.limit).offset(page.offset);
  return { rows, ...page };
}
