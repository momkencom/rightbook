import assert from "node:assert/strict";
import test from "node:test";
import { AccountingValidationError, validateJournalLines } from "./balance";

test("accepts balanced entries without floating-point arithmetic", () => {
  assert.deepEqual(validateJournalLines([
    { accountId: "cash", debit: "100.1001", credit: "0" },
    { accountId: "sales", debit: "0", credit: "100.1001" },
  ]), { debitTotal: "100.1001", creditTotal: "100.1001" });
});

test("rejects unbalanced entries", () => {
  assert.throws(() => validateJournalLines([
    { accountId: "cash", debit: "100", credit: "0" },
    { accountId: "sales", debit: "0", credit: "99.99" },
  ]), AccountingValidationError);
});

test("rejects lines with both debit and credit", () => {
  assert.throws(() => validateJournalLines([
    { accountId: "cash", debit: "10", credit: "1" },
    { accountId: "sales", debit: "0", credit: "9" },
  ]), /positive debit or a positive credit/);
});

test("rejects zero-value lines and one-line entries", () => {
  assert.throws(() => validateJournalLines([
    { accountId: "cash", debit: "0", credit: "0" },
    { accountId: "sales", debit: "1", credit: "0" },
  ]), /positive debit or a positive credit/);
  assert.throws(() => validateJournalLines([
    { accountId: "cash", debit: "1", credit: "0" },
  ]), /at least two lines/);
});

test("rejects precision beyond four decimal places and negative values", () => {
  assert.throws(() => validateJournalLines([
    { accountId: "cash", debit: "1.00001", credit: "0" },
    { accountId: "sales", debit: "0", credit: "1.00001" },
  ]), /Invalid monetary amount/);
  assert.throws(() => validateJournalLines([
    { accountId: "cash", debit: "-1", credit: "0" },
    { accountId: "sales", debit: "0", credit: "-1" },
  ]), /Invalid monetary amount/);
});
