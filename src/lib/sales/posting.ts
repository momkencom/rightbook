import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  accounts, accountingPeriods, auditEvents, companies, items, journalEntries,
  journalLines, organizationMembers, purchaseBillLines, purchaseBills,
  salesInvoiceLines, salesInvoices, taxCodes,
} from "@/db/schema";
import { validateJournalLines, type JournalLineInput } from "../accounting/balance";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type PostingLine = {
  accountId: string;
  description: string;
  debit: string;
  credit: string;
};

function amount(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Invalid posting amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  return String(value / 10_000n) + "." + (value % 10_000n).toString().padStart(4, "0");
}

function aggregate(lines: PostingLine[]): PostingLine[] {
  const totals = new Map<string, { debit: bigint; credit: bigint; description: string }>();
  for (const line of lines) {
    const current = totals.get(line.accountId) ?? { debit: 0n, credit: 0n, description: line.description };
    current.debit += amount(line.debit);
    current.credit += amount(line.credit);
    totals.set(line.accountId, current);
  }
  return [...totals.entries()].map(([accountId, value]) => ({
    accountId, description: value.description,
    debit: format(value.debit), credit: format(value.credit),
  })).filter((line) => amount(line.debit) > 0n || amount(line.credit) > 0n);
}

export function buildSalesInvoiceJournalLines(input: {
  total: string;
  lines: Array<{ description: string; lineSubtotal: string; taxAmount: string; incomeAccountId: string; taxAccountId: string | null }>;
  receivableAccountId: string;
}): JournalLineInput[] {
  const lines: PostingLine[] = [{
    accountId: input.receivableAccountId, description: "Accounts receivable",
    debit: input.total, credit: "0",
  }];
  for (const line of input.lines) {
    lines.push({
      accountId: line.incomeAccountId, description: line.description,
      debit: "0", credit: line.lineSubtotal,
    });
    if (amount(line.taxAmount) > 0n) {
      if (!line.taxAccountId) throw new Error("A sales tax liability account is required for every taxable invoice line.");
      lines.push({
        accountId: line.taxAccountId, description: "Output tax — " + line.description,
        debit: "0", credit: line.taxAmount,
      });
    }
  }
  const result = aggregate(lines);
  validateJournalLines(result);
  return result;
}

export function buildPurchaseBillJournalLines(input: {
  total: string;
  lines: Array<{ description: string; lineSubtotal: string; taxAmount: string; expenseAccountId: string; taxAccountId: string | null }>;
  payableAccountId: string;
}): JournalLineInput[] {
  const lines: PostingLine[] = [{
    accountId: input.payableAccountId, description: "Accounts payable",
    debit: "0", credit: input.total,
  }];
  for (const line of input.lines) {
    lines.push({
      accountId: line.expenseAccountId, description: line.description,
      debit: line.lineSubtotal, credit: "0",
    });
    if (amount(line.taxAmount) > 0n) {
      if (!line.taxAccountId) throw new Error("A recoverable purchase tax account is required for every taxable bill line.");
      lines.push({
        accountId: line.taxAccountId, description: "Recoverable tax — " + line.description,
        debit: line.taxAmount, credit: "0",
      });
    }
  }
  const result = aggregate(lines);
  validateJournalLines(result);
  return result;
}

async function assertMembership(tx: Transaction, companyId: string, actorUserId: string) {
  const [company] = await tx.select({
    organizationId: companies.organizationId, baseCurrency: companies.baseCurrency,
  }).from(companies).where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await tx.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
  return company;
}

async function assertOpenPeriod(tx: Transaction, companyId: string, entryDate: Date) {
  const [period] = await tx.select({ id: accountingPeriods.id }).from(accountingPeriods)
    .where(and(
      eq(accountingPeriods.companyId, companyId), eq(accountingPeriods.status, "open"),
      lte(accountingPeriods.startsAt, entryDate), gte(accountingPeriods.endsAt, entryDate),
    )).limit(1);
  if (!period) throw new Error("The document date is outside an open accounting period.");
}

function requireAccountType(expected: Map<string, string>, accountId: string, type: string) {\n  const existing = expected.get(accountId);\n  if (existing && existing !== type) throw new Error("A ledger account cannot serve multiple posting roles with different account types.");\n  expected.set(accountId, type);\n}\n\nasync function assertAccountTypes(tx: Transaction, companyId: string, expected: Map<string, string>) {
  const ids = [...expected.keys()];
  const found = await tx.select({ id: accounts.id, type: accounts.type }).from(accounts)
    .where(and(eq(accounts.companyId, companyId), inArray(accounts.id, ids)));
  if (found.length !== ids.length) throw new Error("Every posting account must belong to the selected company.");
  for (const account of found) {
    if (account.type !== expected.get(account.id)) {
      throw new Error("Posting account " + account.id + " must have type " + expected.get(account.id) + ".");
    }
  }
}

export async function postSalesInvoice(input: {
  companyId: string; invoiceId: string; actorUserId: string; receivableAccountId: string;
}) {
  return db.transaction(async (tx) => {
    const [invoice] = await tx.select().from(salesInvoices)
      .where(and(eq(salesInvoices.id, input.invoiceId), eq(salesInvoices.companyId, input.companyId)))
      .for("update");
    if (!invoice) throw new Error("Sales invoice not found for this company.");
    if (invoice.status !== "draft") throw new Error("Only draft sales invoices can be posted.");
    const company = await assertMembership(tx, input.companyId, input.actorUserId);
    if (invoice.currency !== company.baseCurrency) throw new Error("Foreign-currency posting is not supported until exchange-rate accounting is enabled.");
    await assertOpenPeriod(tx, input.companyId, invoice.issueDate);

    const invoiceLines = await tx.select().from(salesInvoiceLines)
      .where(and(eq(salesInvoiceLines.companyId, input.companyId), eq(salesInvoiceLines.invoiceId, invoice.id)));
    if (!invoiceLines.length) throw new Error("A sales invoice requires at least one line.");
    const itemIds = [...new Set(invoiceLines.flatMap((line) => line.itemId ? [line.itemId] : []))];
    if (invoiceLines.some((line) => !line.itemId)) throw new Error("Every invoice line must reference an item with a configured income account.");
    const itemRows = await tx.select({ id: items.id, incomeAccountId: items.incomeAccountId }).from(items)
      .where(and(eq(items.companyId, input.companyId), inArray(items.id, itemIds)));
    const itemById = new Map(itemRows.map((item) => [item.id, item]));
    const taxIds = [...new Set(invoiceLines.flatMap((line) => line.taxCodeId ? [line.taxCodeId] : []))];
    const taxRows = taxIds.length ? await tx.select({
      id: taxCodes.id, liabilityAccountId: taxCodes.liabilityAccountId,
    }).from(taxCodes).where(and(eq(taxCodes.companyId, input.companyId), inArray(taxCodes.id, taxIds))) : [];
    const taxById = new Map(taxRows.map((tax) => [tax.id, tax.liabilityAccountId]));
    const mapped = invoiceLines.map((line) => {
      const incomeAccountId = line.itemId ? itemById.get(line.itemId)?.incomeAccountId : null;
      if (!incomeAccountId) throw new Error("Every sales item must have an income account configured.");
      return {
        description: line.description, lineSubtotal: line.lineSubtotal, taxAmount: line.taxAmount,
        incomeAccountId, taxAccountId: line.taxCodeId ? taxById.get(line.taxCodeId) ?? null : null,
      };
    });
    const journalLinesInput = buildSalesInvoiceJournalLines({
      total: invoice.total, lines: mapped, receivableAccountId: input.receivableAccountId,
    });
    const expected = new Map<string, string>([[input.receivableAccountId, "asset"]]);
    for (const line of mapped) {
      expected.set(line.incomeAccountId, "income");
      if (amount(line.taxAmount) > 0n && line.taxAccountId) expected.set(line.taxAccountId, "liability");
    }
    await assertAccountTypes(tx, input.companyId, expected);
    const [entry] = await tx.insert(journalEntries).values({
      companyId: input.companyId, entryNumber: "SI-" + invoice.invoiceNumber,
      entryDate: invoice.issueDate, memo: invoice.memo ?? "Sales invoice " + invoice.invoiceNumber,
      status: "posted", currency: invoice.currency, postedAt: new Date(),
    }).returning({ id: journalEntries.id, entryNumber: journalEntries.entryNumber });
    await tx.insert(journalLines).values(journalLinesInput.map((line) => ({
      companyId: input.companyId, journalEntryId: entry.id, ...line,
    })));
    const [updated] = await tx.update(salesInvoices).set({ status: "issued", issuedAt: new Date() })
      .where(and(eq(salesInvoices.id, invoice.id), eq(salesInvoices.companyId, input.companyId), eq(salesInvoices.status, "draft")))
      .returning({ id: salesInvoices.id, invoiceNumber: salesInvoices.invoiceNumber });
    if (!updated) throw new Error("Invoice changed while posting; retry after refreshing.");
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "sales_invoice",
      entityId: invoice.id, action: "posted",
      details: { journalEntryId: entry.id, entryNumber: entry.entryNumber, total: invoice.total, currency: invoice.currency },
    });
    return { ...updated, journalEntryId: entry.id, entryNumber: entry.entryNumber, status: "issued" as const };
  });
}

export async function postPurchaseBill(input: {
  companyId: string; billId: string; actorUserId: string; payableAccountId: string;
}) {
  return db.transaction(async (tx) => {
    const [bill] = await tx.select().from(purchaseBills)
      .where(and(eq(purchaseBills.id, input.billId), eq(purchaseBills.companyId, input.companyId)))
      .for("update");
    if (!bill) throw new Error("Purchase bill not found for this company.");
    if (bill.status !== "draft") throw new Error("Only draft purchase bills can be posted.");
    const company = await assertMembership(tx, input.companyId, input.actorUserId);
    if (bill.currency !== company.baseCurrency) throw new Error("Foreign-currency posting is not supported until exchange-rate accounting is enabled.");
    await assertOpenPeriod(tx, input.companyId, bill.issueDate);

    const billLines = await tx.select().from(purchaseBillLines)
      .where(and(eq(purchaseBillLines.companyId, input.companyId), eq(purchaseBillLines.billId, bill.id)));
    if (!billLines.length) throw new Error("A purchase bill requires at least one line.");
    const itemIds = [...new Set(billLines.flatMap((line) => line.itemId ? [line.itemId] : []))];
    if (billLines.some((line) => !line.itemId)) throw new Error("Every bill line must reference an item with a configured expense account.");
    const itemRows = await tx.select({ id: items.id, expenseAccountId: items.expenseAccountId }).from(items)
      .where(and(eq(items.companyId, input.companyId), inArray(items.id, itemIds)));
    const itemById = new Map(itemRows.map((item) => [item.id, item]));
    const taxIds = [...new Set(billLines.flatMap((line) => line.taxCodeId ? [line.taxCodeId] : []))];
    const taxRows = taxIds.length ? await tx.select({
      id: taxCodes.id, recoverableAccountId: taxCodes.recoverableAccountId,
    }).from(taxCodes).where(and(eq(taxCodes.companyId, input.companyId), inArray(taxCodes.id, taxIds))) : [];
    const taxById = new Map(taxRows.map((tax) => [tax.id, tax.recoverableAccountId]));
    const mapped = billLines.map((line) => {
      const expenseAccountId = line.itemId ? itemById.get(line.itemId)?.expenseAccountId : null;
      if (!expenseAccountId) throw new Error("Every purchase item must have an expense account configured.");
      return {
        description: line.description, lineSubtotal: line.lineSubtotal, taxAmount: line.taxAmount,
        expenseAccountId, taxAccountId: line.taxCodeId ? taxById.get(line.taxCodeId) ?? null : null,
      };
    });
    const journalLinesInput = buildPurchaseBillJournalLines({
      total: bill.total, lines: mapped, payableAccountId: input.payableAccountId,
    });
    const expected = new Map<string, string>([[input.payableAccountId, "liability"]]);
    for (const line of mapped) {
      expected.set(line.expenseAccountId, "expense");
      if (amount(line.taxAmount) > 0n && line.taxAccountId) expected.set(line.taxAccountId, "asset");
    }
    await assertAccountTypes(tx, input.companyId, expected);
    const [entry] = await tx.insert(journalEntries).values({
      companyId: input.companyId, entryNumber: "PB-" + bill.billNumber,
      entryDate: bill.issueDate, memo: bill.memo ?? "Purchase bill " + bill.billNumber,
      status: "posted", currency: bill.currency, postedAt: new Date(),
    }).returning({ id: journalEntries.id, entryNumber: journalEntries.entryNumber });
    await tx.insert(journalLines).values(journalLinesInput.map((line) => ({
      companyId: input.companyId, journalEntryId: entry.id, ...line,
    })));
    const [updated] = await tx.update(purchaseBills).set({ status: "recorded", recordedAt: new Date() })
      .where(and(eq(purchaseBills.id, bill.id), eq(purchaseBills.companyId, input.companyId), eq(purchaseBills.status, "draft")))
      .returning({ id: purchaseBills.id, billNumber: purchaseBills.billNumber });
    if (!updated) throw new Error("Bill changed while posting; retry after refreshing.");
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "purchase_bill",
      entityId: bill.id, action: "posted",
      details: { journalEntryId: entry.id, entryNumber: entry.entryNumber, total: bill.total, currency: bill.currency },
    });
    return { ...updated, journalEntryId: entry.id, entryNumber: entry.entryNumber, status: "recorded" as const };
  });
}
