import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { companies, customers, organizationMembers, purchaseBills, salesInvoices, vendors } from "@/db/schema";
import { buildAgingReport } from "./aging";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function assertMember(tx: Transaction, companyId: string, actorUserId: string) {
  const [company] = await tx.select({ organizationId: companies.organizationId }).from(companies)
    .where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await tx.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
}

function reportsByCurrency<T extends { currency: string }>(
  rows: T[],
  asOfDate: Date | string,
  map: (row: T) => { id: string; partyId: string; documentNumber: string; dueDate: Date; total: string; amountPaid: string },
) {
  const grouped = new Map<string, T[]>();
  for (const row of rows) grouped.set(row.currency, [...(grouped.get(row.currency) ?? []), row]);
  return Object.fromEntries([...grouped.entries()].map(([currency, entries]) => [
    currency, buildAgingReport(entries.map(map), asOfDate),
  ]));
}

export async function getReceivablesAging(input: {
  companyId: string; actorUserId: string; asOfDate: Date | string;
}) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId));
  const rows = await db.select({
    id: salesInvoices.id, partyId: customers.id, partyName: customers.displayName,
    documentNumber: salesInvoices.invoiceNumber, dueDate: salesInvoices.dueDate,
    currency: salesInvoices.currency, total: salesInvoices.total, amountPaid: salesInvoices.amountPaid,
  }).from(salesInvoices).innerJoin(customers, and(
    eq(customers.id, salesInvoices.customerId), eq(customers.companyId, salesInvoices.companyId),
  )).where(and(eq(salesInvoices.companyId, input.companyId),
    inArray(salesInvoices.status, ["issued", "partially_paid"])));
  return reportsByCurrency(rows, input.asOfDate, (row) => ({
    id: row.id, partyId: row.partyId, partyName: row.partyName, documentNumber: row.documentNumber,
    dueDate: row.dueDate, total: row.total, amountPaid: row.amountPaid,
  }));
}

export async function getPayablesAging(input: {
  companyId: string; actorUserId: string; asOfDate: Date | string;
}) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId));
  const rows = await db.select({
    id: purchaseBills.id, partyId: vendors.id, partyName: vendors.displayName,
    documentNumber: purchaseBills.billNumber, dueDate: purchaseBills.dueDate,
    currency: purchaseBills.currency, total: purchaseBills.total, amountPaid: purchaseBills.amountPaid,
  }).from(purchaseBills).innerJoin(vendors, and(
    eq(vendors.id, purchaseBills.vendorId), eq(vendors.companyId, purchaseBills.companyId),
  )).where(and(eq(purchaseBills.companyId, input.companyId),
    inArray(purchaseBills.status, ["recorded", "partially_paid"])));
  return reportsByCurrency(rows, input.asOfDate, (row) => ({
    id: row.id, partyId: row.partyId, partyName: row.partyName, documentNumber: row.documentNumber,
    dueDate: row.dueDate, total: row.total, amountPaid: row.amountPaid,
  }));
}
