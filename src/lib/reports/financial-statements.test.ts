import assert from "node:assert/strict";
import test from "node:test";
import { buildBalanceSheet, buildProfitAndLoss, buildTrialBalance } from "./financial-statements";

const ledger = [
  { accountId: "cash", code: "1000", name: "Cash", type: "asset" as const, normalBalance: "debit" as const, debit: "150.0000", credit: "20.0000" },
  { accountId: "ar", code: "1100", name: "Receivables", type: "asset" as const, normalBalance: "debit" as const, debit: "50.0000", credit: "0.0000" },
  { accountId: "ap", code: "2000", name: "Payables", type: "liability" as const, normalBalance: "credit" as const, debit: "0.0000", credit: "40.0000" },
  { accountId: "equity", code: "3000", name: "Owner equity", type: "equity" as const, normalBalance: "credit" as const, debit: "0.0000", credit: "100.0000" },
  { accountId: "sales", code: "4000", name: "Sales", type: "income" as const, normalBalance: "credit" as const, debit: "0.0000", credit: "100.0000" },
  { accountId: "expense", code: "5000", name: "Expenses", type: "expense" as const, normalBalance: "debit" as const, debit: "40.0000", credit: "0.0000" },
];

test("trial balance reports debit and credit balances and reconciles", () => {
  const report = buildTrialBalance(ledger);
  assert.equal(report.totalDebits, "230.0000");
  assert.equal(report.totalCredits, "240.0000");
  assert.equal(report.difference, "-10.0000");
});

test("profit and loss derives income, expenses and net income exactly", () => {
  const report = buildProfitAndLoss(ledger);
  assert.equal(report.totalIncome, "100.0000");
  assert.equal(report.totalExpenses, "40.0000");
  assert.equal(report.netIncome, "60.0000");
});

test("balance sheet includes current earnings and balances", () => {
  const report = buildBalanceSheet(ledger);
  assert.equal(report.totalAssets, "180.0000");
  assert.equal(report.totalLiabilities, "40.0000");
  assert.equal(report.totalEquity, "100.0000");
  assert.equal(report.currentEarnings, "60.0000");
  assert.equal(report.totalLiabilitiesAndEquity, "200.0000");
  assert.equal(report.difference, "-20.0000");
});
