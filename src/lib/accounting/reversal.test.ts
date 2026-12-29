import assert from "node:assert/strict";
import test from "node:test";
import { buildReversalJournalLines } from "./reversal";

test("reversal swaps every debit and credit and remains balanced", () => {
  assert.deepEqual(buildReversalJournalLines([
    { accountId: "cash", description: "Cash", debit: "100.0000", credit: "0.0000" },
    { accountId: "income", description: "Revenue", debit: "0.0000", credit: "100.0000" },
  ]), [
    { accountId: "cash", description: "Reversal: Cash", debit: "0.0000", credit: "100.0000" },
    { accountId: "income", description: "Reversal: Revenue", debit: "100.0000", credit: "0.0000" },
  ]);
});

test("reversal refuses an unbalanced source entry", () => {
  assert.throws(() => buildReversalJournalLines([
    { accountId: "cash", debit: "100.0000", credit: "0.0000" },
    { accountId: "income", debit: "0.0000", credit: "90.0000" },
  ]), /not balanced/);
});
