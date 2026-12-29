import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { accounts, companies, journalEntries, journalLines, organizationMembers } from "@/db/schema";
import {
  buildBalanceSheet, buildProfitAndLoss, buildTrialBalance,
  type LedgerAccountType, type LedgerBalanceInput, type LedgerNormalBalance,
} from "./financial-statements";

async function assertMember(companyId: string, actorUserId: string) {
  const [company] = await db.select({ organizationId: companies.organizationId }).from(companies)
    .where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await db.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
}

function validDate(value: Date | string, label: string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error(label + " must be a valid date.");
  return date;
}

async function ledgerRows(input: {
  companyId: string; actorUserId: string; startDate?: Date | string; endDate: Date | string;
}): Promise<LedgerBalanceInput[]> {
  await assertMember(input.companyId, input.actorUserId);
  const endDate = validDate(input.endDate, "End date");
  const conditions = [
    eq(journalEntries.companyId, input.companyId),
    eq(journalEntries.status, "posted"),
    lte(journalEntries.entryDate, endDate),
    eq(journalLines.companyId, input.companyId),
    eq(accounts.companyId, input.companyId),
  ];
  if (input.startDate !== undefined) conditions.push(gte(journalEntries.entryDate, validDate(input.startDate, "Start date")));
  const rows = await db.select({
    accountId: accounts.id, code: accounts.code, name: accounts.name,
    type: accounts.type, normalBalance: accounts.normalBalance,
    debit: journalLines.debit, credit: journalLines.credit,
  }).from(journalLines)
    .innerJoin(journalEntries, and(
      eq(journalEntries.id, journalLines.journalEntryId),
      eq(journalEntries.companyId, journalLines.companyId),
    ))
    .innerJoin(accounts, and(
      eq(accounts.id, journalLines.accountId),
      eq(accounts.companyId, journalLines.companyId),
    ))
    .where(and(...conditions));
  return rows.map((row) => ({
    ...row,
    type: row.type as LedgerAccountType,
    normalBalance: row.normalBalance as LedgerNormalBalance,
  }));
}

export async function getTrialBalance(input: {
  companyId: string; actorUserId: string; asOfDate: Date | string;
}) {
  const lines = await ledgerRows({ ...input, endDate: input.asOfDate });
  return { asOfDate: validDate(input.asOfDate, "As-of date").toISOString(), ...buildTrialBalance(lines) };
}

export async function getProfitAndLoss(input: {
  companyId: string; actorUserId: string; startDate: Date | string; endDate: Date | string;
}) {
  const startDate = validDate(input.startDate, "Start date");
  const endDate = validDate(input.endDate, "End date");
  if (startDate > endDate) throw new Error("Start date cannot be after end date.");
  const lines = await ledgerRows({ ...input, startDate, endDate });
  return { startDate: startDate.toISOString(), endDate: endDate.toISOString(), ...buildProfitAndLoss(lines) };
}

export async function getBalanceSheet(input: {
  companyId: string; actorUserId: string; asOfDate: Date | string;
}) {
  const lines = await ledgerRows({ ...input, endDate: input.asOfDate });
  return { asOfDate: validDate(input.asOfDate, "As-of date").toISOString(), ...buildBalanceSheet(lines) };
}
