import assert from "node:assert/strict";
import test from "node:test";
import { hasPermission } from "./permissions";

test("owners and admins can perform every supported operation", () => {
  for (const role of ["owner", "admin"]) {
    for (const permission of [
      "company.read", "members.manage", "master_data.read", "master_data.write", "sales.read", "sales.write",
      "purchasing.read", "purchasing.write", "accounting.read", "accounting.write",
      "banking.read", "banking.write", "inventory.read", "inventory.write", "reports.read", "audit.read",
    ] as const) assert.equal(hasPermission(role, permission), true);
  }
});

test("viewer role is read-only and cannot post or mutate master data", () => {
  assert.equal(hasPermission("viewer", "reports.read"), true);
  assert.equal(hasPermission("viewer", "sales.read"), true);
  assert.equal(hasPermission("viewer", "sales.write"), false);
  assert.equal(hasPermission("viewer", "accounting.write"), false);
  assert.equal(hasPermission("viewer", "master_data.write"), false);
});

test("domain roles are constrained to their responsibilities", () => {
  assert.equal(hasPermission("sales", "sales.write"), true);
  assert.equal(hasPermission("sales", "members.manage"), false);
  assert.equal(hasPermission("sales", "purchasing.write"), false);
  assert.equal(hasPermission("purchasing", "purchasing.write"), true);
  assert.equal(hasPermission("purchasing", "sales.write"), false);
  assert.equal(hasPermission("inventory_manager", "inventory.write"), true);
  assert.equal(hasPermission("inventory_manager", "accounting.write"), false);
  assert.equal(hasPermission("accountant", "accounting.write"), true);
});

test("unknown roles and permissions are denied by default", () => {
  assert.equal(hasPermission("unknown", "reports.read"), false);
});
