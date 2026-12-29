import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "./password";

test("password hashing uses a salted scrypt hash and verifies the correct password", async () => {
  const password = "correct horse battery staple 2026";
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.equal(first.includes(password), false);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword("incorrect password", first), false);
});

test("password hashing enforces the configured length bounds", async () => {
  await assert.rejects(() => hashPassword("short"), /12 and 256/);
  await assert.rejects(() => hashPassword("x".repeat(257)), /12 and 256/);
});
