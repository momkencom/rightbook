import assert from "node:assert/strict";
import test from "node:test";
import { canCreateInitialAdministrator, getSetupSecondsRemaining } from "./initial-setup-policy";

const start = new Date("2026-12-30T00:00:00.000Z");

test("allows setup only during the first ten minutes and before an administrator exists", () => {
  assert.equal(canCreateInitialAdministrator({ startedAt: start, now: new Date(start.getTime() + 1), hasAdministrator: false }), true);
  assert.equal(canCreateInitialAdministrator({ startedAt: start, now: new Date(start.getTime() + 599_999), hasAdministrator: false }), true);
  assert.equal(canCreateInitialAdministrator({ startedAt: start, now: new Date(start.getTime() + 600_000), hasAdministrator: false }), false);
  assert.equal(canCreateInitialAdministrator({ startedAt: start, now: new Date(start.getTime() + 1), hasAdministrator: true }), false);
});

test("reports a non-negative whole-second countdown", () => {
  assert.equal(getSetupSecondsRemaining(start, new Date(start.getTime() + 1_500)), 599);
  assert.equal(getSetupSecondsRemaining(start, new Date(start.getTime() + 600_000)), 0);
});
