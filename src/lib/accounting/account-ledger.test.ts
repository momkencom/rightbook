import assert from "node:assert/strict";
import test from "node:test";
import { buildAccountLedger } from "./account-ledger";

test("account ledger sorts movements and maintains a debit-normal running balance", () => {
  const report = buildAccountLedger("debit", [
    { entryDate: "2026-01-03", entryNumber: "JE-3", description: "Payment", debit: "0.0000", credit: "20.0000" },
    { entryDate: "2026-01-01", entryNumber: "JE-1", description: "Opening", debit: "100.0000", credit: "0.0000" },
    { entryDate: "2026-01-02", entryNumber: "JE-2", description: "Receipt", debit: "50.0000", credit: "0.0000" },
  ]);
  assert.deepEqual(report.rows.map((row) => row.entryNumber), ["JE-1", "JE-2", "JE-3"]);
  assert.equal(report.rows[2].runningBalance, "130.0000");
  assert.equal(report.endingBalance, "130.0000");
});

test("credit-normal ledger reports negative balances when debits exceed credits", () => {
  const report = buildAccountLedger("credit", [
    { entryDate: "2026-01-01", entryNumber: "JE-1", description: "Debit adjustment", debit: "15.0000", credit: "0.0000" },\n    { entryDate: "2026-01-02", entryNumber: "JE-2", description: "Credit adjustment", debit: "0.0000", credit: "5.0000" },
  ]);
  assert.equal(report.endingBalance, "-10.0000");
});

test("account ledger rejects malformed amounts and dates", () => {
  assert.throws(() => buildAccountLedger("debit", [
    { entryDate: "bad-date", entryNumber: "JE-1", description: "Bad", debit: "10.0000", credit: "0.0000" },
  ]), /valid date/);
});

test("period ledger preserves the opening balance from earlier movements", () => {
  const report = buildAccountLedger("debit", [
    { entryDate: "2026-01-01", entryNumber: "JE-1", description: "Opening", debit: "100.0000", credit: "0.0000" },
    { entryDate: "2026-02-01", entryNumber: "JE-2", description: "Period receipt", debit: "25.0000", credit: "0.0000" },
  ], "2026-02-01");
  assert.equal(report.openingBalance, "100.0000");
  assert.equal(report.rows.length, 1);
  assert.equal(report.rows[0].runningBalance, "125.0000");
  assert.equal(report.debitTotal, "25.0000");
});
