import assert from "node:assert/strict";
import test from "node:test";
import { validateEditableFields } from "./edit-policy";

test("accepts only non-empty descriptive edits for each master-data kind", () => {
  assert.equal(validateEditableFields("customer", { displayName: "New name" }).valid, true);
  assert.equal(validateEditableFields("vendor", { email: "ap@example.com" }).valid, true);
  assert.equal(validateEditableFields("item", { salesPrice: "15.0000", unit: "box" }).valid, true);
  assert.equal(validateEditableFields("tax-code", { name: "VAT updated", rate: "7.5000" }).valid, true);
});

test("rejects currency, identity, kind and ledger mapping changes", () => {
  assert.equal(validateEditableFields("customer", { currency: "EUR" }).valid, false);
  assert.equal(validateEditableFields("vendor", { code: "V-2" }).valid, false);
  assert.equal(validateEditableFields("item", { incomeAccountId: "account-id" }).valid, false);
  assert.equal(validateEditableFields("item", { kind: "service" }).valid, false);
  assert.equal(validateEditableFields("tax-code", { liabilityAccountId: "account-id" }).valid, false);
});

test("rejects empty patches and unknown master-data kinds", () => {
  assert.equal(validateEditableFields("customer", {}).valid, false);
  assert.equal(validateEditableFields("unknown", { name: "x" }).valid, false);
});
