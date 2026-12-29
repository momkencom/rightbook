import assert from "node:assert/strict";
import test from "node:test";
import { buildPartyStatement } from "./statements";

test("customer statements calculate opening, running and closing balances", () => {
  const result = buildPartyStatement([
    { id: "i2", number: "INV-002", date: "2026-02-10", kind: "invoice", amount: "125.0000" },
    { id: "p1", number: "REC-001", date: "2026-02-15", kind: "payment", amount: "25.0000" },
    { id: "i1", number: "INV-001", date: "2026-01-20", kind: "invoice", amount: "100.0000" },
  ], { startDate: "2026-02-01", endDate: "2026-02-28", direction: "receivable" });

  assert.equal(result.openingBalance, "100.0000");
  assert.deepEqual(result.rows.map((row) => row.balance), ["225.0000", "200.0000"]);
  assert.equal(result.totalDebits, "125.0000");
  assert.equal(result.totalCredits, "25.0000");
  assert.equal(result.closingBalance, "200.0000");
});

test("vendor statements reduce the payable balance when payments are made", () => {
  const result = buildPartyStatement([
    { id: "b1", number: "BILL-001", date: "2026-03-01", kind: "invoice", amount: "80.0000" },
    { id: "p1", number: "PAY-001", date: "2026-03-05", kind: "payment", amount: "30.0000" },
  ], { startDate: "2026-03-01", endDate: "2026-03-31", direction: "payable" });

  assert.equal(result.rows[0].credit, "80.0000");
  assert.equal(result.rows[0].balance, "80.0000");
  assert.equal(result.rows[1].debit, "30.0000");
  assert.equal(result.rows[1].balance, "50.0000");
  assert.equal(result.closingBalance, "50.0000");
});

test("statements reject invalid ranges and malformed amounts", () => {
  assert.throws(() => buildPartyStatement([], {
    startDate: "2026-04-02", endDate: "2026-04-01", direction: "receivable",
  }), /start date/);
  assert.throws(() => buildPartyStatement([], {
    startDate: "2026-02-30", endDate: "2026-03-31", direction: "receivable",
  }), /dates must be valid/);
  assert.throws(() => buildPartyStatement([
    { id: "x", number: "X", date: "2026-04-01", kind: "invoice", amount: "1.00000" },
  ], { startDate: "2026-04-01", endDate: "2026-04-30", direction: "receivable" }), /amount/);
});

test("customer overpayments remain visible as a credit balance", () => {
  const result = buildPartyStatement([
    { id: "p", number: "REC-001", date: "2026-04-01", kind: "payment", amount: "12.5000" },
  ], { startDate: "2026-04-01", endDate: "2026-04-30", direction: "receivable" });
  assert.equal(result.closingBalance, "-12.5000");
  assert.equal(result.totalCredits, "12.5000");
});
