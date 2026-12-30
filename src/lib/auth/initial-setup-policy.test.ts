import assert from "node:assert/strict";
import test from "node:test";
import { canCreateInitialAdministrator } from "./initial-setup-policy";

test("keeps first-run setup available indefinitely until an administrator exists", () => {
  assert.equal(canCreateInitialAdministrator({ hasAdministrator: false }), true);
});

test("closes first-run setup as soon as an administrator exists", () => {
  assert.equal(canCreateInitialAdministrator({ hasAdministrator: true }), false);
});
