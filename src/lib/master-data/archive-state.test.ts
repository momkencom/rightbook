import assert from "node:assert/strict";
import test from "node:test";
import { getMasterDataArchiveAction } from "./archive-state";

test("master-data deactivation is recorded as an archive action", () => {
  assert.equal(getMasterDataArchiveAction(false), "archived");
});

test("master-data reactivation is recorded as a restore action", () => {
  assert.equal(getMasterDataArchiveAction(true), "reactivated");
});
