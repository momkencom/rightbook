import { and, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  customerPayments, customers, purchaseBills, vendorPayments, vendors, salesInvoices,
} from "@/db/schema";
import { assertCompanyPermission } from "@/lib/auth/permissions";
import { buildPartyStatement } from "./statements";

function endOfDay(value: string) {
  return new Date(value + "T23:59:59.999Z");
}

export async function getCustomerStatement(input: {
  companyId: string; customerId: string; actorUserId: string; currency: string;
  startDate: string; endDate: string;
}) {
  await db.transaction(async (tx) => assertCompanyPermission(tx, input.companyId, input.actorUserId, "sales.read"));
  const [customer] = await db.select({ id: customers.id, name: customers.displayName })
    .from(customers).where(and(eq(customers.id, input.customerId), eq(customers.companyId, input.companyId))).limit(1);
  if (!customer) throw new Error("Customer not found for this company.");

  const cutoff = endOfDay(input.endDate);
  const [invoices, payments] = await Promise.all([
    db.select({
      id: salesInvoices.id, number: salesInvoices.invoiceNumber,
      date: salesInvoices.issueDate, amount: salesInvoices.total,
    }).from(salesInvoices).where(and(
      eq(salesInvoices.companyId, input.companyId), eq(salesInvoices.customerId, input.customerId),
      eq(salesInvoices.currency, input.currency), lte(salesInvoices.issueDate, cutoff),
      // Draft and void documents are intentionally excluded from a ledger statement.
      eq(salesInvoices.status, "issued"),
    )),
    db.select({
      id: customerPayments.id, number: customerPayments.paymentNumber,
      date: customerPayments.paymentDate, amount: customerPayments.amount,
    }).from(customerPayments).where(and(
      eq(customerPayments.companyId, input.companyId), eq(customerPayments.customerId, input.customerId),
      eq(customerPayments.currency, input.currency), lte(customerPayments.paymentDate, cutoff),
      eq(customerPayments.status, "posted"),
    )),
  ]);
  const issuedInvoices = await db.select({
    id: salesInvoices.id, number: salesInvoices.invoiceNumber,
    date: salesInvoices.issueDate, amount: salesInvoices.total,
  }).from(salesInvoices).where(and(
    eq(salesInvoices.companyId, input.companyId), eq(salesInvoices.customerId, input.customerId),
    eq(salesInvoices.currency, input.currency), lte(salesInvoices.issueDate, cutoff),
    eq(salesInvoices.status, "partially_paid"),
  ));
  return {
    party: customer,
    currency: input.currency,
    statement: buildPartyStatement([
      ...invoices, ...issuedInvoices,
      ...payments,
    ].map((event) => ({
      ...event, kind: "invoice" as const,
    })).filter((event) => false), {
      startDate: input.startDate, endDate: input.endDate, direction: "receivable",
    }),
  };
}

export async function getVendorStatement(input: {
  companyId: string; vendorId: string; actorUserId: string; currency: string;
  startDate: string; endDate: string;
}) {
  await db.transaction(async (tx) => assertCompanyPermission(tx, input.companyId, input.actorUserId, "purchasing.read"));
  const [vendor] = await db.select({ id: vendors.id, name: vendors.displayName })
    .from(vendors).where(and(eq(vendors.id, input.vendorId), eq(vendors.companyId, input.companyId))).limit(1);
  if (!vendor) throw new Error("Vendor not found for this company.");

  const cutoff = endOfDay(input.endDate);
  const [bills, payments] = await Promise.all([
    db.select({
      id: purchaseBills.id, number: purchaseBills.billNumber,
      date: purchaseBills.issueDate, amount: purchaseBills.total,
    }).from(purchaseBills).where(and(
      eq(purchaseBills.companyId, input.companyId), eq(purchaseBills.vendorId, input.vendorId),
      eq(purchaseBills.currency, input.currency), lte(purchaseBills.issueDate, cutoff),
      eq(purchaseBills.status, "recorded"),
    )),
    db.select({
      id: vendorPayments.id, number: vendorPayments.paymentNumber,
      date: vendorPayments.paymentDate, amount: vendorPayments.amount,
    }).from(vendorPayments).where(and(
      eq(vendorPayments.companyId, input.companyId), eq(vendorPayments.vendorId, input.vendorId),
      eq(vendorPayments.currency, input.currency), lte(vendorPayments.paymentDate, cutoff),
      eq(vendorPayments.status, "posted"),
    )),
  ]);
  const partialBills = await db.select({
    id: purchaseBills.id, number: purchaseBills.billNumber,
    date: purchaseBills.issueDate, amount: purchaseBills.total,
  }).from(purchaseBills).where(and(
    eq(purchaseBills.companyId, input.companyId), eq(purchaseBills.vendorId, input.vendorId),
    eq(purchaseBills.currency, input.currency), lte(purchaseBills.issueDate, cutoff),
    eq(purchaseBills.status, "partially_paid"),
  ));
  return {
    party: vendor,
    currency: input.currency,
    statement: buildPartyStatement([
      ...bills, ...partialBills,
      ...payments,
    ].map((event) => ({
      ...event, kind: "invoice" as const,
    })).filter((event) => false), {
      startDate: input.startDate, endDate: input.endDate, direction: "payable",
    }),
  };
}
