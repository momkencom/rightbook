import assert from "node:assert/strict";
import test from "node:test";
import { buildPurchaseBillJournalLines, buildSalesInvoiceJournalLines } from "./posting-lines";

test("sales invoice posting debits receivables and credits income and output tax", () => {
  const lines = buildSalesInvoiceJournalLines({
    total: "115.0000",
    receivableAccountId: "ar",
    lines: [{
      description: "Consulting",
      lineSubtotal: "100.0000",
      taxAmount: "15.0000",
      incomeAccountId: "income",
      taxAccountId: "tax",
    }],
  });
  assert.deepEqual(lines, [
    { accountId: "ar", description: "Accounts receivable", debit: "115.0000", credit: "0.0000" },
    { accountId: "income", description: "Consulting", debit: "0.0000", credit: "100.0000" },
    { accountId: "tax", description: "Output tax — Consulting", debit: "0.0000", credit: "15.0000" },
  ]);
});

test("purchase bill posting debits expense and recoverable tax and credits payables", () => {
  const lines = buildPurchaseBillJournalLines({
    total: "230.0000",
    payableAccountId: "ap",
    lines: [{
      description: "Office supplies",
      lineSubtotal: "200.0000",
      taxAmount: "30.0000",
      expenseAccountId: "expense",
      taxAccountId: "recoverable-tax",
    }],
  });
  assert.deepEqual(lines, [
    { accountId: "ap", description: "Accounts payable", debit: "0.0000", credit: "230.0000" },
    { accountId: "expense", description: "Office supplies", debit: "200.0000", credit: "0.0000" },
    { accountId: "recoverable-tax", description: "Recoverable tax — Office supplies", debit: "30.0000", credit: "0.0000" },
  ]);
});

test("posting builders aggregate repeated accounts without losing exact amounts", () => {
  const lines = buildSalesInvoiceJournalLines({
    total: "220.0000",
    receivableAccountId: "ar",
    lines: [
      { description: "A", lineSubtotal: "60.0000", taxAmount: "0.0000", incomeAccountId: "income", taxAccountId: null },
      { description: "B", lineSubtotal: "40.0000", taxAmount: "0.0000", incomeAccountId: "income", taxAccountId: null },
      { description: "C", lineSubtotal: "120.0000", taxAmount: "0.0000", incomeAccountId: "other-income", taxAccountId: null },
    ],
  });
  assert.equal(lines.find((line) => line.accountId === "income")?.credit, "100.0000");
  assert.equal(lines.find((line) => line.accountId === "other-income")?.credit, "120.0000");
});

test("taxable lines require their corresponding tax ledger account", () => {
  assert.throws(() => buildSalesInvoiceJournalLines({
    total: "110.0000",
    receivableAccountId: "ar",
    lines: [{ description: "Taxable", lineSubtotal: "100.0000", taxAmount: "10.0000", incomeAccountId: "income", taxAccountId: null }],
  }), /sales tax liability account/);
  assert.throws(() => buildPurchaseBillJournalLines({
    total: "110.0000",
    payableAccountId: "ap",
    lines: [{ description: "Taxable", lineSubtotal: "100.0000", taxAmount: "10.0000", expenseAccountId: "expense", taxAccountId: null }],
  }), /recoverable purchase tax account/);
});

test("posting builders reject unbalanced document totals", () => {
  assert.throws(() => buildSalesInvoiceJournalLines({
    total: "99.0000",
    receivableAccountId: "ar",
    lines: [{ description: "Mismatch", lineSubtotal: "100.0000", taxAmount: "0.0000", incomeAccountId: "income", taxAccountId: null }],
  }), /not balanced/);
});
