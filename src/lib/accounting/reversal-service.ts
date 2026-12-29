import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { accounts, accountingPeriods, auditEvents, companies, customerPayments, journalEntries, journalLines, organizationMembers, purchaseBills, salesInvoices, vendorPayments } from "@/db/schema";
import { buildReversalJournalLines } from "./reversal";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function assertMember(tx: Transaction, companyId: string, actorUserId: string) {
  const [company] = await tx.select({ organizationId: companies.organizationId }).from(companies)
    .where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await tx.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
}

export async function reverseJournalEntry(input: {
  companyId: string; journalEntryId: string; actorUserId: string; reversalDate: Date | string; reason: string;
}) {
  const reversalDate = input.reversalDate instanceof Date ? input.reversalDate : new Date(input.reversalDate);
  if (!Number.isFinite(reversalDate.getTime())) throw new Error("Reversal date must be valid.");
  if (!input.reason.trim()) throw new Error("A reversal reason is required.");
  return db.transaction(async (tx) => {
    const [original] = await tx.select().from(journalEntries).where(and(
      eq(journalEntries.id, input.journalEntryId), eq(journalEntries.companyId, input.companyId))).for("update");
    if (!original) throw new Error("Journal entry not found for this company.");
    if (original.status !== "posted") throw new Error("Only posted journal entries can be reversed.");
    if (original.entryNumber.startsWith("REV-")) throw new Error("A reversal entry cannot itself be reversed.");
    await assertMember(tx, input.companyId, input.actorUserId);
    const [salesSource] = await tx.select({ id: salesInvoices.id }).from(salesInvoices)
      .where(and(eq(salesInvoices.companyId, input.companyId), eq(salesInvoices.journalEntryId, original.id))).limit(1);
    const [purchaseSource] = await tx.select({ id: purchaseBills.id }).from(purchaseBills)
      .where(and(eq(purchaseBills.companyId, input.companyId), eq(purchaseBills.journalEntryId, original.id))).limit(1);
    const [customerPaymentSource] = await tx.select({ id: customerPayments.id }).from(customerPayments)
      .where(and(eq(customerPayments.companyId, input.companyId), eq(customerPayments.journalEntryId, original.id))).limit(1);
    const [vendorPaymentSource] = await tx.select({ id: vendorPayments.id }).from(vendorPayments)
      .where(and(eq(vendorPayments.companyId, input.companyId), eq(vendorPayments.journalEntryId, original.id))).limit(1);
    if (salesSource || purchaseSource || customerPaymentSource || vendorPaymentSource) {
      throw new Error("Document-linked entries must be reversed through their source-document workflow.");
    }
    const [period] = await tx.select({ id: accountingPeriods.id }).from(accountingPeriods).where(and(
      eq(accountingPeriods.companyId, input.companyId), eq(accountingPeriods.status, "open"),
      lte(accountingPeriods.startsAt, reversalDate), gte(accountingPeriods.endsAt, reversalDate))).limit(1);
    if (!period) throw new Error("The reversal date is outside an open accounting period.");
    const reversalNumber = "REV-" + original.id.replaceAll("-", "").slice(0, 12);
    const [existing] = await tx.select({ id: journalEntries.id }).from(journalEntries).where(and(
      eq(journalEntries.companyId, input.companyId), eq(journalEntries.entryNumber, reversalNumber))).limit(1);
    if (existing) throw new Error("This journal entry has already been reversed.");
    const originalLines = await tx.select().from(journalLines).where(and(
      eq(journalLines.companyId, input.companyId), eq(journalLines.journalEntryId, original.id)));
    const reversedLines = buildReversalJournalLines(originalLines.map((line) => ({
      accountId: line.accountId, description: line.description ?? undefined,
      debit: line.debit, credit: line.credit,
    })));
    const accountIds = [...new Set(reversedLines.map((line) => line.accountId))];
    const companyAccounts = await tx.select({ id: accounts.id }).from(accounts).where(and(
      eq(accounts.companyId, input.companyId), inArray(accounts.id, accountIds)));
    if (companyAccounts.length !== accountIds.length) throw new Error("Every reversal account must belong to the selected company.");
    const [reversal] = await tx.insert(journalEntries).values({
      companyId: input.companyId, entryNumber: reversalNumber, entryDate: reversalDate,
      memo: "Reversal of " + original.entryNumber + ": " + input.reason.trim(),
      status: "posted", currency: original.currency, postedAt: new Date(),
    }).returning({ id: journalEntries.id, entryNumber: journalEntries.entryNumber });
    await tx.insert(journalLines).values(reversedLines.map((line) => ({
      companyId: input.companyId, journalEntryId: reversal.id, ...line,
    })));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "journal_entry",
      entityId: original.id, action: "reversed",
      details: { reversalJournalEntryId: reversal.id, reversalEntryNumber: reversal.entryNumber, reason: input.reason.trim() },
    });
    return { originalJournalEntryId: original.id, reversalJournalEntryId: reversal.id, entryNumber: reversal.entryNumber };
  });
}
