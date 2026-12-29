import { and, asc, desc, eq, gt, inArray, lt, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  accounts, auditEvents, bankAccounts, bankReconciliationTransactions,
  bankReconciliations, bankTransactions, companies, journalEntries,
  journalLines, organizationMembers,
} from "@/db/schema";
import { calculateBankReconciliation } from "./reconciliation";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type ImportedBankTransaction = {
  externalId: string; transactionDate: Date | string; description: string;
  direction: "in" | "out"; amount: string; reference?: string;
};

function units(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Bank amounts must be non-negative with at most four decimal places.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  return String(value / 10_000n) + "." + (value % 10_000n).toString().padStart(4, "0");
}

function validDate(value: Date | string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Bank date must be valid.");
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

export async function createBankAccount(input: {
  companyId: string; actorUserId: string; ledgerAccountId: string; name: string;
  bankName?: string; accountNumberLast4?: string; currency: string; openingBalance?: string;
}) {
  return db.transaction(async (tx) => {
    const company = await assertMember(tx, input.companyId, input.actorUserId);
    if (input.currency !== company.baseCurrency) throw new Error("Foreign-currency bank accounts require exchange-rate accounting, which is not enabled yet.");
    if (!input.name.trim()) throw new Error("Bank account name is required.");
    units(input.openingBalance ?? "0.0000");
    if (input.accountNumberLast4 && !/^\d{4}$/.test(input.accountNumberLast4)) throw new Error("Account number suffix must contain exactly four digits.");
    const [ledgerAccount] = await tx.select({ id: accounts.id, type: accounts.type }).from(accounts).where(and(
      eq(accounts.id, input.ledgerAccountId), eq(accounts.companyId, input.companyId)));
    if (!ledgerAccount || ledgerAccount.type !== "asset") throw new Error("A bank account must link to an asset ledger account in this company.");
    const [bankAccount] = await tx.insert(bankAccounts).values({
      companyId: input.companyId, ledgerAccountId: ledgerAccount.id, name: input.name.trim(),
      bankName: input.bankName, accountNumberLast4: input.accountNumberLast4,
      currency: input.currency, openingBalance: input.openingBalance ?? "0.0000", active: true,
    }).returning({ id: bankAccounts.id, name: bankAccounts.name, currency: bankAccounts.currency });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "bank_account",
      entityId: bankAccount.id, action: "created",
      details: { name: bankAccount.name, currency: bankAccount.currency, ledgerAccountId: ledgerAccount.id },
    });
    return bankAccount;
  });
}

export async function importBankTransactions(input: {
  companyId: string; actorUserId: string; bankAccountId: string; transactions: ImportedBankTransaction[];
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId);
    const [bankAccount] = await tx.select({ id: bankAccounts.id, active: bankAccounts.active })
      .from(bankAccounts).where(and(eq(bankAccounts.id, input.bankAccountId), eq(bankAccounts.companyId, input.companyId))).for("update");
    if (!bankAccount || !bankAccount.active) throw new Error("Active bank account not found for this company.");
    if (input.transactions.length === 0) throw new Error("At least one bank transaction is required.");
    const seen = new Set<string>();
    const values = input.transactions.map((row) => {
      if (!row.externalId.trim() || seen.has(row.externalId)) throw new Error("Every imported bank row requires a unique external ID.");
      seen.add(row.externalId);
      if (units(row.amount) <= 0n) throw new Error("Bank transaction amount must be positive.");
      if (!row.description.trim()) throw new Error("Bank transaction description is required.");
      return {
        companyId: input.companyId, bankAccountId: input.bankAccountId, externalId: row.externalId.trim(),
        transactionDate: validDate(row.transactionDate), description: row.description.trim(),
        reference: row.reference, direction: row.direction, amount: row.amount, status: "imported" as const,
      };
    });
    const inserted = await tx.insert(bankTransactions).values(values).onConflictDoNothing().returning({
      id: bankTransactions.id, externalId: bankTransactions.externalId,
    });
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "bank_account",
      entityId: bankAccount.id, action: "transactions_imported",
      details: { received: values.length, inserted: inserted.length, duplicatesSkipped: values.length - inserted.length },
    });
    return { inserted, duplicatesSkipped: values.length - inserted.length };
  });
}

export async function matchBankTransaction(input: {
  companyId: string; actorUserId: string; bankTransactionId: string; journalEntryId: string;
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId);
    const [reference] = await tx.select({ bankAccountId: bankTransactions.bankAccountId }).from(bankTransactions).where(and(
      eq(bankTransactions.id, input.bankTransactionId), eq(bankTransactions.companyId, input.companyId)));
    if (!reference) throw new Error("Bank transaction not found for this company.");
    const [bankAccount] = await tx.select().from(bankAccounts).where(and(
      eq(bankAccounts.id, reference.bankAccountId), eq(bankAccounts.companyId, input.companyId))).for("update");
    if (!bankAccount || !bankAccount.active) throw new Error("Active bank account not found.");
    const [bankTransaction] = await tx.select().from(bankTransactions).where(and(
      eq(bankTransactions.id, input.bankTransactionId), eq(bankTransactions.companyId, input.companyId))).for("update");
    if (!bankTransaction) throw new Error("Bank transaction not found for this company.");
    if (bankTransaction.status !== "imported") throw new Error("Only unmatched imported bank transactions can be matched.");
    const [entry] = await tx.select().from(journalEntries).where(and(
      eq(journalEntries.id, input.journalEntryId), eq(journalEntries.companyId, input.companyId),
      eq(journalEntries.status, "posted"))).for("update");
    if (!entry) throw new Error("Posted journal entry not found for this company.");
    if (entry.currency !== bankAccount.currency) throw new Error("Bank transaction and journal entry currencies must match.");
    const lines = await tx.select({ debit: journalLines.debit, credit: journalLines.credit }).from(journalLines).where(and(
      eq(journalLines.companyId, input.companyId), eq(journalLines.journalEntryId, entry.id),
      eq(journalLines.accountId, bankAccount.ledgerAccountId)));
    let debit = 0n;
    let credit = 0n;
    for (const line of lines) { debit += units(line.debit); credit += units(line.credit); }
    const bankMovement = debit - credit;
    const expected = bankTransaction.direction === "in" ? units(bankTransaction.amount) : -units(bankTransaction.amount);
    if (bankMovement !== expected) throw new Error("Journal entry movement on the selected bank ledger account does not match this bank transaction.");
    await tx.update(bankTransactions).set({ status: "matched", matchedJournalEntryId: entry.id })
      .where(and(eq(bankTransactions.id, bankTransaction.id), eq(bankTransactions.status, "imported")));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "bank_transaction",
      entityId: bankTransaction.id, action: "matched",
      details: { journalEntryId: entry.id, entryNumber: entry.entryNumber },
    });
    return { bankTransactionId: bankTransaction.id, journalEntryId: entry.id, status: "matched" as const };
  });
}

export async function reconcileBankStatement(input: {
  companyId: string; actorUserId: string; bankAccountId: string;
  statementDate: Date | string; statementEndingBalance: string; bankTransactionIds: string[];
}) {
  return db.transaction(async (tx) => {
    await assertMember(tx, input.companyId, input.actorUserId);
    const [bankAccount] = await tx.select().from(bankAccounts).where(and(
      eq(bankAccounts.id, input.bankAccountId), eq(bankAccounts.companyId, input.companyId),
      eq(bankAccounts.active, true))).for("update");
    if (!bankAccount) throw new Error("Active bank account not found for this company.");
    const statementDate = validDate(input.statementDate);
    const [previous] = await tx.select().from(bankReconciliations).where(and(
      eq(bankReconciliations.companyId, input.companyId), eq(bankReconciliations.bankAccountId, bankAccount.id),
      eq(bankReconciliations.status, "completed"), lt(bankReconciliations.statementDate, statementDate)))
      .orderBy(desc(bankReconciliations.statementDate)).limit(1);
    const openingBalance = previous?.statementEndingBalance ?? bankAccount.openingBalance;
    const startDate = previous?.statementDate;
    const ids = [...new Set(input.bankTransactionIds)];
    if (ids.length !== input.bankTransactionIds.length) throw new Error("A bank transaction can only be selected once per reconciliation.");
    const conditions = [
      eq(bankTransactions.companyId, input.companyId),
      eq(bankTransactions.bankAccountId, bankAccount.id),
      inArray(bankTransactions.status, ["imported", "matched"]),
      lte(bankTransactions.transactionDate, statementDate),
    ];
    if (startDate) conditions.push(gt(bankTransactions.transactionDate, startDate));
    const candidates = await tx.select().from(bankTransactions).where(and(...conditions))
      .orderBy(asc(bankTransactions.transactionDate), asc(bankTransactions.id)).for("update");
    if (candidates.some((transaction) => transaction.status !== "matched")) {
      throw new Error("Every imported bank transaction in the statement period must be matched or explicitly ignored before reconciliation.");
    }
    const candidateIds = new Set(candidates.map((transaction) => transaction.id));
    if (ids.length !== candidates.length || ids.some((id) => !candidateIds.has(id))) {
      throw new Error("Reconciliation must include every matched bank transaction in the statement period.");
    }
    const result = calculateBankReconciliation({
      openingBalance, statementEndingBalance: input.statementEndingBalance,
      transactions: candidates.map((transaction) => ({ direction: transaction.direction as "in" | "out", amount: transaction.amount })),
    });
    if (!result.isReconciled) throw new Error("Bank statement does not reconcile. Difference: " + result.difference);
    const [reconciliation] = await tx.insert(bankReconciliations).values({
      companyId: input.companyId, bankAccountId: bankAccount.id, statementDate,
      openingBalance, statementEndingBalance: input.statementEndingBalance,
      status: "completed", completedAt: new Date(),
    }).returning({ id: bankReconciliations.id });
    if (candidates.length) {
      await tx.insert(bankReconciliationTransactions).values(candidates.map((transaction) => ({
        companyId: input.companyId, reconciliationId: reconciliation.id, bankTransactionId: transaction.id,
      })));
      await tx.update(bankTransactions).set({ status: "reconciled", reconciledAt: new Date() })
        .where(inArray(bankTransactions.id, candidates.map((transaction) => transaction.id)));
    }
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId, entityType: "bank_reconciliation",
      entityId: reconciliation.id, action: "completed",
      details: { statementDate: statementDate.toISOString(), openingBalance, statementEndingBalance: input.statementEndingBalance, transactionCount: candidates.length },
    });
    return { reconciliationId: reconciliation.id, ...result, transactionCount: candidates.length };
  });
}

export async function listBankAccounts(input: { companyId: string; actorUserId: string }) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId));
  return db.select({
    id: bankAccounts.id, name: bankAccounts.name, bankName: bankAccounts.bankName,
    accountNumberLast4: bankAccounts.accountNumberLast4, currency: bankAccounts.currency,
    openingBalance: bankAccounts.openingBalance, active: bankAccounts.active,
    ledgerAccountId: bankAccounts.ledgerAccountId, ledgerAccountName: accounts.name,
  }).from(bankAccounts).innerJoin(accounts, and(
    eq(accounts.id, bankAccounts.ledgerAccountId), eq(accounts.companyId, bankAccounts.companyId),
  )).where(eq(bankAccounts.companyId, input.companyId)).orderBy(asc(bankAccounts.name));
}

export async function listBankTransactions(input: {
  companyId: string; actorUserId: string; bankAccountId: string; limit?: number; offset?: number;
}) {
  await db.transaction(async (tx) => assertMember(tx, input.companyId, input.actorUserId));
  const [account] = await db.select({ id: bankAccounts.id }).from(bankAccounts).where(and(
    eq(bankAccounts.id, input.bankAccountId), eq(bankAccounts.companyId, input.companyId),
  ));
  if (!account) throw new Error("Bank account not found for this company.");
  const limit = Math.min(Math.max(input.limit ?? 100, 1), 500);
  const offset = Math.max(input.offset ?? 0, 0);
  const rows = await db.select().from(bankTransactions).where(and(
    eq(bankTransactions.companyId, input.companyId), eq(bankTransactions.bankAccountId, account.id),
  )).orderBy(desc(bankTransactions.transactionDate), desc(bankTransactions.id)).limit(limit).offset(offset);
  return { rows, limit, offset };
}
