import { and, asc, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { assertCompanyPermission, type Permission } from "@/lib/auth/permissions";
import { accounts, companies, journalEntries, journalLines, organizationMembers } from "@/db/schema";
import { buildAccountLedger } from "./account-ledger";

async function assertMember(companyId: string, actorUserId: string) {
  await db.transaction(async (tx) => assertCompanyPermission(tx, companyId, actorUserId, "accounting.read"));
}

function parseDate(value: Date | string, label: string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error(label + " must be a valid date.");
  return date;
}

export async function getAccountLedger(input: {
  companyId: string; actorUserId: string; accountId: string;
  startDate?: Date | string; endDate: Date | string;
}) {
  await assertMember(input.companyId, input.actorUserId);
  const [account] = await db.select({
    id: accounts.id, code: accounts.code, name: accounts.name, normalBalance: accounts.normalBalance,
  }).from(accounts).where(and(eq(accounts.id, input.accountId), eq(accounts.companyId, input.companyId)));
  if (!account) throw new Error("Account not found for this company.");
  const endDate = parseDate(input.endDate, "End date");
  const conditions = [
    eq(journalEntries.companyId, input.companyId),
    eq(journalEntries.status, "posted"),
    eq(journalLines.companyId, input.companyId),
    eq(journalLines.accountId, account.id),
    lte(journalEntries.entryDate, endDate),
  ];
  if (input.startDate !== undefined && parseDate(input.startDate, "Start date") > endDate) {
    throw new Error("Start date cannot be after end date.");
  }
  const movements = await db.select({
    entryDate: journalEntries.entryDate,
    entryNumber: journalEntries.entryNumber,
    description: journalLines.description,
    debit: journalLines.debit,
    credit: journalLines.credit,
  }).from(journalLines).innerJoin(journalEntries, and(
    eq(journalEntries.id, journalLines.journalEntryId),
    eq(journalEntries.companyId, journalLines.companyId),
  )).where(and(...conditions)).orderBy(asc(journalEntries.entryDate), asc(journalEntries.entryNumber));
  return {
    account,
    ...buildAccountLedger(account.normalBalance as "debit" | "credit", movements.map((movement) => ({
      ...movement, description: movement.description ?? movement.entryNumber,
    })), input.startDate),
  };
}
