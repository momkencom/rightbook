import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, customerPayments, customers, items, organizationMembers, purchaseBillLines, purchaseBills, salesInvoiceLines, salesInvoices, taxCodes, vendorPayments, vendors } from "@/db/schema";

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

export async function getSalesInvoiceDetails(input: { companyId: string; actorUserId: string; invoiceId: string }) {
  await assertMember(input.companyId, input.actorUserId);
  const [invoice] = await db.select({
    id: salesInvoices.id, invoiceNumber: salesInvoices.invoiceNumber,
    customerId: salesInvoices.customerId, customerName: customers.displayName,
    issueDate: salesInvoices.issueDate, dueDate: salesInvoices.dueDate,
    currency: salesInvoices.currency, subtotal: salesInvoices.subtotal,
    taxTotal: salesInvoices.taxTotal, total: salesInvoices.total,
    amountPaid: salesInvoices.amountPaid, status: salesInvoices.status,
    memo: salesInvoices.memo, journalEntryId: salesInvoices.journalEntryId,
  }).from(salesInvoices).innerJoin(customers, and(
    eq(customers.id, salesInvoices.customerId), eq(customers.companyId, salesInvoices.companyId),
  )).where(and(eq(salesInvoices.companyId, input.companyId), eq(salesInvoices.id, input.invoiceId))).limit(1);
  if (!invoice) throw new Error("Sales invoice not found for this company.");
  const lines = await db.select({
    id: salesInvoiceLines.id, description: salesInvoiceLines.description,
    quantity: salesInvoiceLines.quantity, unitPrice: salesInvoiceLines.unitPrice,
    lineSubtotal: salesInvoiceLines.lineSubtotal, taxRate: salesInvoiceLines.taxRate,
    taxAmount: salesInvoiceLines.taxAmount, lineTotal: salesInvoiceLines.lineTotal,
    itemName: items.name, taxCodeName: taxCodes.name,
  }).from(salesInvoiceLines)
    .leftJoin(items, and(eq(items.id, salesInvoiceLines.itemId), eq(items.companyId, salesInvoiceLines.companyId)))
    .leftJoin(taxCodes, and(eq(taxCodes.id, salesInvoiceLines.taxCodeId), eq(taxCodes.companyId, salesInvoiceLines.companyId)))
    .where(and(eq(salesInvoiceLines.companyId, input.companyId), eq(salesInvoiceLines.invoiceId, invoice.id)));
  return { invoice, lines };
}

export async function getPurchaseBillDetails(input: { companyId: string; actorUserId: string; billId: string }) {
  await assertMember(input.companyId, input.actorUserId);
  const [bill] = await db.select({
    id: purchaseBills.id, billNumber: purchaseBills.billNumber,
    vendorId: purchaseBills.vendorId, vendorName: vendors.displayName,
    issueDate: purchaseBills.issueDate, dueDate: purchaseBills.dueDate,
    currency: purchaseBills.currency, subtotal: purchaseBills.subtotal,
    taxTotal: purchaseBills.taxTotal, total: purchaseBills.total,
    amountPaid: purchaseBills.amountPaid, status: purchaseBills.status,
    memo: purchaseBills.memo, journalEntryId: purchaseBills.journalEntryId,
  }).from(purchaseBills).innerJoin(vendors, and(
    eq(vendors.id, purchaseBills.vendorId), eq(vendors.companyId, purchaseBills.companyId),
  )).where(and(eq(purchaseBills.companyId, input.companyId), eq(purchaseBills.id, input.billId))).limit(1);
  if (!bill) throw new Error("Purchase bill not found for this company.");
  const lines = await db.select({
    id: purchaseBillLines.id, description: purchaseBillLines.description,
    quantity: purchaseBillLines.quantity, unitPrice: purchaseBillLines.unitPrice,
    lineSubtotal: purchaseBillLines.lineSubtotal, taxRate: purchaseBillLines.taxRate,
    taxAmount: purchaseBillLines.taxAmount, lineTotal: purchaseBillLines.lineTotal,
    itemName: items.name, taxCodeName: taxCodes.name,
  }).from(purchaseBillLines)
    .leftJoin(items, and(eq(items.id, purchaseBillLines.itemId), eq(items.companyId, purchaseBillLines.companyId)))
    .leftJoin(taxCodes, and(eq(taxCodes.id, purchaseBillLines.taxCodeId), eq(taxCodes.companyId, purchaseBillLines.companyId)))
    .where(and(eq(purchaseBillLines.companyId, input.companyId), eq(purchaseBillLines.billId, bill.id)));
  return { bill, lines };
}

export async function listCustomerPayments(input: { companyId: string; actorUserId: string; limit?: number; offset?: number }) {
  await assertMember(input.companyId, input.actorUserId);
  const page = pagination(input.limit, input.offset);
  const rows = await db.select({
    id: customerPayments.id, paymentNumber: customerPayments.paymentNumber,
    customerId: customerPayments.customerId, customerName: customers.displayName,
    paymentDate: customerPayments.paymentDate, currency: customerPayments.currency,
    amount: customerPayments.amount, method: customerPayments.method,
    status: customerPayments.status, journalEntryId: customerPayments.journalEntryId,
  }).from(customerPayments).innerJoin(customers, and(
    eq(customers.id, customerPayments.customerId), eq(customers.companyId, customerPayments.companyId),
  )).where(eq(customerPayments.companyId, input.companyId))
    .orderBy(desc(customerPayments.paymentDate), desc(customerPayments.id)).limit(page.limit).offset(page.offset);
  return { rows, ...page };
}

export async function listVendorPayments(input: { companyId: string; actorUserId: string; limit?: number; offset?: number }) {
  await assertMember(input.companyId, input.actorUserId);
  const page = pagination(input.limit, input.offset);
  const rows = await db.select({
    id: vendorPayments.id, paymentNumber: vendorPayments.paymentNumber,
    vendorId: vendorPayments.vendorId, vendorName: vendors.displayName,
    paymentDate: vendorPayments.paymentDate, currency: vendorPayments.currency,
    amount: vendorPayments.amount, method: vendorPayments.method,
    status: vendorPayments.status, journalEntryId: vendorPayments.journalEntryId,
  }).from(vendorPayments).innerJoin(vendors, and(
    eq(vendors.id, vendorPayments.vendorId), eq(vendors.companyId, vendorPayments.companyId),
  )).where(eq(vendorPayments.companyId, input.companyId))
    .orderBy(desc(vendorPayments.paymentDate), desc(vendorPayments.id)).limit(page.limit).offset(page.offset);
  return { rows, ...page };
}
