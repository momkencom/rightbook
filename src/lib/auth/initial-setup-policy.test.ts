import assert from "node:assert/strict";
import test from "node:test";
import {
  canCreateInitialAdministrator,
  isSameOriginHost,
} from "./initial-setup-policy";

test("keeps first-run setup available indefinitely until an administrator exists", () => {
  assert.equal(canCreateInitialAdministrator({ hasAdministrator: false }), true);
});

test("closes first-run setup as soon as an administrator exists", () => {
  assert.equal(canCreateInitialAdministrator({ hasAdministrator: true }), false);
});

test("accepts the public host when a reverse proxy changes the request scheme", () => {
  assert.equal(isSameOriginHost("https://rb.momken.com", "rb.momken.com"), true);
});

test("rejects a different origin host", () => {
  assert.equal(isSameOriginHost("https://attacker.example", "rb.momken.com"), false);
});

test("rejects malformed origins and missing request hosts", () => {
  assert.equal(isSameOriginHost("not a URL", "rb.momken.com"), false);
  assert.equal(isSameOriginHost("https://rb.momken.com", ""), false);
});
