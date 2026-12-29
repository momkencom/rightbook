import test from "node:test";
import assert from "node:assert/strict";
import { isEditableDraftStatus } from "./document-state";

test("only draft documents are editable", () => {
  assert.equal(isEditableDraftStatus("draft"), true);
  for (const status of ["issued", "partially_paid", "paid", "recorded", "voided"]) {
    assert.equal(isEditableDraftStatus(status), false, status);
  }
});
