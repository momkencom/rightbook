import { and, eq, inArray, lte, gte } from "drizzle-orm";
import { db } from "@/db";
import { assertCompanyPermission } from "@/lib/auth/permissions";
import { accounts, accountingPeriods, auditEvents, companies, journalEntries, journalLines, organizationMembers } from "@/db/schema";
import { validateJournalLines, type JournalLineInput } from "./balance";

export async function postJournalEntry(input: {
  companyId: string;
  entryId: string;
  actorUserId: string;
  lines: JournalLineInput[];
}) {
  const totals = validateJournalLines(input.lines);
  const accountIds = [...new Set(input.lines.map((line) => line.accountId))];

  return db.transaction(async (tx) => {
    await assertCompanyPermission(tx, input.companyId, input.actorUserId, "accounting.write");
    const [entry] = await tx
      .select({ id: journalEntries.id, entryDate: journalEntries.entryDate, status: journalEntries.status })
      .from(journalEntries)
      .where(and(eq(journalEntries.id, input.entryId), eq(journalEntries.companyId, input.companyId)))
      .for("update");

    if (!entry) throw new Error("Journal entry not found for this company.");
    if (entry.status !== "draft") throw new Error("Only draft journal entries can be posted.");

    const [company] = await tx
      .select({ organizationId: companies.organizationId })
      .from(companies)
      .where(eq(companies.id, input.companyId));
    if (!company) throw new Error("Company not found.");

    const [membership] = await tx
      .select({ id: organizationMembers.id })
      .from(organizationMembers)
      .where(and(
        eq(organizationMembers.organizationId, company.organizationId),
        eq(organizationMembers.userId, input.actorUserId),
      ));
    if (!membership) throw new Error("Actor is not a member of the owning organization.");

    const [period] = await tx
      .select({ id: accountingPeriods.id })
      .from(accountingPeriods)
      .where(and(
        eq(accountingPeriods.companyId, input.companyId),
        eq(accountingPeriods.status, "open"),
        lte(accountingPeriods.startsAt, entry.entryDate),
        gte(accountingPeriods.endsAt, entry.entryDate),
      ))
      .limit(1);
    if (!period) throw new Error("The journal date is outside an open accounting period.");

    const validAccounts = await tx
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.companyId, input.companyId), inArray(accounts.id, accountIds)));
    if (validAccounts.length !== accountIds.length) {
      throw new Error("Every journal account must belong to the selected company.");
    }

    await tx.insert(journalLines).values(input.lines.map((line) => ({
      companyId: input.companyId,
      journalEntryId: input.entryId,
      accountId: line.accountId,
      description: line.description,
      debit: line.debit,
      credit: line.credit,
    })));

    const [posted] = await tx
      .update(journalEntries)
      .set({ status: "posted", postedAt: new Date() })
      .where(and(eq(journalEntries.id, input.entryId), eq(journalEntries.companyId, input.companyId), eq(journalEntries.status, "draft")))
      .returning({ id: journalEntries.id, entryNumber: journalEntries.entryNumber });
    if (!posted) throw new Error("Journal entry changed while posting; retry after refreshing.");

    await tx.insert(auditEvents).values({
      companyId: input.companyId,
      actorUserId: input.actorUserId,
      entityType: "journal_entry",
      entityId: input.entryId,
      action: "posted",
      details: { debitTotal: totals.debitTotal, creditTotal: totals.creditTotal, lineCount: input.lines.length },
    });

    return { ...posted, ...totals, lineCount: input.lines.length };
  });
}
