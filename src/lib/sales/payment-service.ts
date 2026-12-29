import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  accounts, accountingPeriods, auditEvents, companies, customerPaymentAllocations,
  customerPayments, customers, journalEntries, journalLines, organizationMembers,
  purchaseBills, salesInvoices, vendorPaymentAllocations, vendorPayments, vendors,
} from "@/db/schema";
import { buildCustomerPaymentJournalLines, buildVendorPaymentJournalLines, validatePaymentAllocations } from "./payments";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type AllocationInput = { documentId: string; amount: string };

function units(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Invalid monetary amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  return String(value / 10_000n) + "." + (value % 10_000n).toString().padStart(4, "0");
}

function validDate(value: string): Date {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Payment date is invalid.");
  return date;
}

async function assertMember(tx: Transaction, companyId: string, actorUserId: string) {
  const [company] = await tx.select({ organizationId: companies.organizationId, baseCurrency: companies.baseCurrency })
    .from(companies).where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await tx.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
  return company;
}

async function assertOpenPeriod(tx: Transaction, companyId: string, date: Date) {
  const [period] = await tx.select({ id: accountingPeriods.id }).from(accountingPeriods)
    .where(and(eq(accountingPeriods.companyId, companyId), eq(accountingPeriods.status, "open"),
      lte(accountingPeriods.startsAt, date), gte(accountingPeriods.endsAt, date))).limit(1);
  if (!period) throw new Error("The payment date is outside an open accounting period.");
}

async function assertAccountTypes(tx: Transaction, companyId: string, expected: Map<string, string>) {
  const ids = [...expected.keys()];
  const found = await tx.select({ id: accounts.id, type: accounts.type }).from(accounts)
    .where(and(eq(accounts.companyId, companyId), inArray(accounts.id, ids)));
  if (found.length !== ids.length) throw new Error("Every payment account must belong to the selected company.");
  for (const account of found) if (account.type !== expected.get(account.id)) {
    throw new Error("Payment account " + account.id + " must have type " + expected.get(account.id) + ".");
  }
}

function allocationInputs(rows: Array<{ invoiceId: string; amount: string }>): AllocationInput[] {
  return rows.map((row) => ({ documentId: row.invoiceId, amount: row.amount }));
}

export async function createCustomerPaymentDraft(input: {
  companyId: string; actorUserId: string; customerId: string; paymentNumber: string;
  paymentDate: string; currency: string; amount: string; method: string;
  reference?: string; allocations: AllocationInput[];
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId);
    const [customer] = await tx.select({ id: customers.id }).from(customers).where(and(
      eq(customers.id, input.customerId), eq(customers.companyId, input.companyId), eq(customers.status, "active")));
    if (!customer) throw new Error("Active customer not found for this company.");
    const ids = [...new Set(input.allocations.map((allocation) => allocation.documentId))];
    if (ids.length !== input.allocations.length) throw new Error("A document may only be allocated once per payment.");
    const invoices = ids.length ? await tx.select().from(salesInvoices).where(and(
      eq(salesInvoices.companyId, input.companyId), eq(salesInvoices.customerId, customer.id),
      inArray(salesInvoices.id, ids))) : [];
    if (invoices.length !== ids.length) throw new Error("Every allocated invoice must belong to this customer and company.");
    const invoiceById = new Map(invoices.map((invoice) => [invoice.id, invoice]));
    const allocationChecks = input.allocations.map((allocation) => {
      const invoice = invoiceById.get(allocation.documentId)!;
      if (!["issued", "partially_paid"].includes(invoice.status)) throw new Error("Only issued or partially paid invoices can receive allocations.");
      if (invoice.currency !== input.currency) throw new Error("Payment and invoice currencies must match.");
      return { documentId: invoice.id, amount: allocation.amount, outstanding: format(units(invoice.total) - units(invoice.amountPaid)) };
    });
    validatePaymentAllocations({ paymentAmount: input.amount, allocations: allocationChecks });
    const [payment] = await tx.insert(customerPayments).values({
      companyId: input.companyId, customerId: customer.id, paymentNumber: input.paymentNumber,
      paymentDate: validDate(input.paymentDate), currency: input.currency, amount: input.amount,
      method: input.method, reference: input.reference, status: "draft",
    }).returning({ id: customerPayments.id, paymentNumber: customerPayments.paymentNumber });
    await tx.insert(customerPaymentAllocations).values(input.allocations.map((allocation) => ({
      companyId: input.companyId, paymentId: payment.id, invoiceId: allocation.documentId, amount: allocation.amount,
    })));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "customer_payment",
      entityId: payment.id, action: "draft_created",
      details: { paymentNumber: payment.paymentNumber, amount: input.amount, currency: input.currency, allocationCount: input.allocations.length },
    });
    return { ...payment, amount: input.amount, status: "draft" as const };
  });
}

export async function createVendorPaymentDraft(input: {
  companyId: string; actorUserId: string; vendorId: string; paymentNumber: string;
  paymentDate: string; currency: string; amount: string; method: string;
  reference?: string; allocations: AllocationInput[];
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId);
    const [vendor] = await tx.select({ id: vendors.id }).from(vendors).where(and(
      eq(vendors.id, input.vendorId), eq(vendors.companyId, input.companyId), eq(vendors.status, "active")));
    if (!vendor) throw new Error("Active vendor not found for this company.");
    const ids = [...new Set(input.allocations.map((allocation) => allocation.documentId))];
    if (ids.length !== input.allocations.length) throw new Error("A document may only be allocated once per payment.");
    const bills = ids.length ? await tx.select().from(purchaseBills).where(and(
      eq(purchaseBills.companyId, input.companyId), eq(purchaseBills.vendorId, vendor.id),
      inArray(purchaseBills.id, ids))) : [];
    if (bills.length !== ids.length) throw new Error("Every allocated bill must belong to this vendor and company.");
    const billById = new Map(bills.map((bill) => [bill.id, bill]));
    const allocationChecks = input.allocations.map((allocation) => {
      const bill = billById.get(allocation.documentId)!;
      if (!["recorded", "partially_paid"].includes(bill.status)) throw new Error("Only recorded or partially paid bills can receive allocations.");
      if (bill.currency !== input.currency) throw new Error("Payment and bill currencies must match.");
      return { documentId: bill.id, amount: allocation.amount, outstanding: format(units(bill.total) - units(bill.amountPaid)) };
    });
    validatePaymentAllocations({ paymentAmount: input.amount, allocations: allocationChecks });
    const [payment] = await tx.insert(vendorPayments).values({
      companyId: input.companyId, vendorId: vendor.id, paymentNumber: input.paymentNumber,
      paymentDate: validDate(input.paymentDate), currency: input.currency, amount: input.amount,
      method: input.method, reference: input.reference, status: "draft",
    }).returning({ id: vendorPayments.id, paymentNumber: vendorPayments.paymentNumber });
    await tx.insert(vendorPaymentAllocations).values(input.allocations.map((allocation) => ({
      companyId: input.companyId, paymentId: payment.id, billId: allocation.documentId, amount: allocation.amount,
    })));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "vendor_payment",
      entityId: payment.id, action: "draft_created",
      details: { paymentNumber: payment.paymentNumber, amount: input.amount, currency: input.currency, allocationCount: input.allocations.length },
    });
    return { ...payment, amount: input.amount, status: "draft" as const };
  });
}

export async function postCustomerPayment(input: {
  companyId: string; paymentId: string; actorUserId: string; cashAccountId: string; receivableAccountId: string;
}) {
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(customerPayments).where(and(
      eq(customerPayments.id, input.paymentId), eq(customerPayments.companyId, input.companyId))).for("update");
    if (!payment) throw new Error("Customer payment not found for this company.");
    if (payment.status !== "draft") throw new Error("Only draft customer payments can be posted.");
    const company = await assertMember(tx, input.companyId, input.actorUserId);
    if (payment.currency !== company.baseCurrency) throw new Error("Foreign-currency payment posting is not supported until exchange-rate accounting is enabled.");
    await assertOpenPeriod(tx, input.companyId, payment.paymentDate);
    const allocations = await tx.select().from(customerPaymentAllocations).where(and(
      eq(customerPaymentAllocations.companyId, input.companyId), eq(customerPaymentAllocations.paymentId, payment.id)));
    const invoiceIds = allocations.map((allocation) => allocation.invoiceId);
    const invoices = invoiceIds.length ? await tx.select().from(salesInvoices).where(and(
      eq(salesInvoices.companyId, input.companyId), inArray(salesInvoices.id, invoiceIds))).for("update") : [];
    if (invoices.length !== invoiceIds.length) throw new Error("An allocated invoice no longer exists in this company.");
    const invoiceById = new Map(invoices.map((invoice) => [invoice.id, invoice]));
    const checks = allocations.map((allocation) => {
      const invoice = invoiceById.get(allocation.invoiceId)!;
      if (invoice.customerId !== payment.customerId || invoice.currency !== payment.currency ||
        !["issued", "partially_paid"].includes(invoice.status)) throw new Error("An allocation no longer matches an open invoice for this customer and currency.");
      return { documentId: invoice.id, amount: allocation.amount, outstanding: format(units(invoice.total) - units(invoice.amountPaid)) };
    });
    validatePaymentAllocations({ paymentAmount: payment.amount, allocations: checks });
    const lines = buildCustomerPaymentJournalLines({
      amount: payment.amount, cashAccountId: input.cashAccountId, receivableAccountId: input.receivableAccountId,
    });
    const expected = new Map([[input.cashAccountId, "asset"], [input.receivableAccountId, "asset"]]);
    await assertAccountTypes(tx, input.companyId, expected);
    const [entry] = await tx.insert(journalEntries).values({
      companyId: input.companyId, entryNumber: "CP-" + payment.paymentNumber,
      entryDate: payment.paymentDate, memo: "Customer payment " + payment.paymentNumber,
      status: "posted", currency: payment.currency, postedAt: new Date(),
    }).returning({ id: journalEntries.id, entryNumber: journalEntries.entryNumber });
    await tx.insert(journalLines).values(lines.map((line) => ({ companyId: input.companyId, journalEntryId: entry.id, ...line })));
    for (const allocation of allocations) {
      const invoice = invoiceById.get(allocation.invoiceId)!;
      const nextPaid = units(invoice.amountPaid) + units(allocation.amount);
      await tx.update(salesInvoices).set({
        amountPaid: format(nextPaid), status: nextPaid === units(invoice.total) ? "paid" : "partially_paid",
      }).where(and(eq(salesInvoices.id, invoice.id), eq(salesInvoices.companyId, input.companyId)));
    }
    await tx.update(customerPayments).set({ status: "posted", journalEntryId: entry.id })
      .where(and(eq(customerPayments.id, payment.id), eq(customerPayments.companyId, input.companyId), eq(customerPayments.status, "draft")));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "customer_payment",
      entityId: payment.id, action: "posted",
      details: { journalEntryId: entry.id, entryNumber: entry.entryNumber, amount: payment.amount, allocationCount: allocations.length },
    });
    return { paymentId: payment.id, journalEntryId: entry.id, entryNumber: entry.entryNumber, status: "posted" as const };
  });
}

export async function postVendorPayment(input: {
  companyId: string; paymentId: string; actorUserId: string; cashAccountId: string; payableAccountId: string;
}) {
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(vendorPayments).where(and(
      eq(vendorPayments.id, input.paymentId), eq(vendorPayments.companyId, input.companyId))).for("update");
    if (!payment) throw new Error("Vendor payment not found for this company.");
    if (payment.status !== "draft") throw new Error("Only draft vendor payments can be posted.");
    const company = await assertMember(tx, input.companyId, input.actorUserId);
    if (payment.currency !== company.baseCurrency) throw new Error("Foreign-currency payment posting is not supported until exchange-rate accounting is enabled.");
    await assertOpenPeriod(tx, input.companyId, payment.paymentDate);
    const allocations = await tx.select().from(vendorPaymentAllocations).where(and(
      eq(vendorPaymentAllocations.companyId, input.companyId), eq(vendorPaymentAllocations.paymentId, payment.id)));
    const billIds = allocations.map((allocation) => allocation.billId);
    const bills = billIds.length ? await tx.select().from(purchaseBills).where(and(
      eq(purchaseBills.companyId, input.companyId), inArray(purchaseBills.id, billIds))).for("update") : [];
    if (bills.length !== billIds.length) throw new Error("An allocated bill no longer exists in this company.");
    const billById = new Map(bills.map((bill) => [bill.id, bill]));
    const checks = allocations.map((allocation) => {
      const bill = billById.get(allocation.billId)!;
      if (bill.vendorId !== payment.vendorId || bill.currency !== payment.currency ||
        !["recorded", "partially_paid"].includes(bill.status)) throw new Error("An allocation no longer matches an open bill for this vendor and currency.");
      return { documentId: bill.id, amount: allocation.amount, outstanding: format(units(bill.total) - units(bill.amountPaid)) };
    });
    validatePaymentAllocations({ paymentAmount: payment.amount, allocations: checks });
    const lines = buildVendorPaymentJournalLines({
      amount: payment.amount, cashAccountId: input.cashAccountId, payableAccountId: input.payableAccountId,
    });
    const expected = new Map([[input.cashAccountId, "asset"], [input.payableAccountId, "liability"]]);
    await assertAccountTypes(tx, input.companyId, expected);
    const [entry] = await tx.insert(journalEntries).values({
      companyId: input.companyId, entryNumber: "VP-" + payment.paymentNumber,
      entryDate: payment.paymentDate, memo: "Vendor payment " + payment.paymentNumber,
      status: "posted", currency: payment.currency, postedAt: new Date(),
    }).returning({ id: journalEntries.id, entryNumber: journalEntries.entryNumber });
    await tx.insert(journalLines).values(lines.map((line) => ({ companyId: input.companyId, journalEntryId: entry.id, ...line })));
    for (const allocation of allocations) {
      const bill = billById.get(allocation.billId)!;
      const nextPaid = units(bill.amountPaid) + units(allocation.amount);
      await tx.update(purchaseBills).set({
        amountPaid: format(nextPaid), status: nextPaid === units(bill.total) ? "paid" : "partially_paid",
      }).where(and(eq(purchaseBills.id, bill.id), eq(purchaseBills.companyId, input.companyId)));
    }
    await tx.update(vendorPayments).set({ status: "posted", journalEntryId: entry.id })
      .where(and(eq(vendorPayments.id, payment.id), eq(vendorPayments.companyId, input.companyId), eq(vendorPayments.status, "draft")));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "vendor_payment",
      entityId: payment.id, action: "posted",
      details: { journalEntryId: entry.id, entryNumber: entry.entryNumber, amount: payment.amount, allocationCount: allocations.length },
    });
    return { paymentId: payment.id, journalEntryId: entry.id, entryNumber: entry.entryNumber, status: "posted" as const };
  });
}
