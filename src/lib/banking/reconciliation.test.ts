import assert from "node:assert/strict";
import test from "node:test";
import { calculateBankReconciliation } from "./reconciliation";

test("bank reconciliation applies deposits and withdrawals to the opening balance", () => {
  const result = calculateBankReconciliation({
    openingBalance: "100.0000",
    statementEndingBalance: "130.0000",
    transactions: [
      { direction: "in", amount: "50.0000" },
      { direction: "out", amount: "20.0000" },
    ],
  });
  assert.equal(result.expectedEndingBalance, "130.0000");
  assert.equal(result.difference, "0.0000");
  assert.equal(result.isReconciled, true);
});

test("bank reconciliation reports a mismatch without hiding it", () => {
  const result = calculateBankReconciliation({
    openingBalance: "100.0000",
    statementEndingBalance: "129.0000",
    transactions: [{ direction: "in", amount: "30.0000" }],
  });
  assert.equal(result.difference, "1.0000");
  assert.equal(result.isReconciled, false);
});

test("bank reconciliation rejects invalid amounts", () => {
  assert.throws(() => calculateBankReconciliation({
    openingBalance: "100.0000",
    statementEndingBalance: "100.0000",
    transactions: [{ direction: "out", amount: "-1.0000" }],
  }), /non-negative/);
});
