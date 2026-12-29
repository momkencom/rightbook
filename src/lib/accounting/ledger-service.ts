import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { accounts, companies, journalEntries, journalLines, organizationMembers } from "@/db/schema";
import { buildAccountLedger } from "./account-ledger";

async function assertMember(companyId: string, actorUserId: string) {
  const [company] = await db.select({ organizationId: companies.organizationId }).from(companies)
    .where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await db.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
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
  if (input.startDate !== undefined) {
    const startDate = parseDate(input.startDate, "Start date");
    if (startDate > endDate) throw new Error("Start date cannot be after end date.");
    conditions.push(gte(journalEntries.entryDate, startDate));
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
    }))),
  };
}
