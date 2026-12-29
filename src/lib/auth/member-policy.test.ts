import assert from "node:assert/strict";
import { test } from "node:test";
import { validateRoleChange } from "./member-policy";

test("admins cannot grant owner or admin privileges", () => {
  assert.throws(() => validateRoleChange({actorRole:"admin",currentRole:"sales",nextRole:"admin",ownerCount:1}), /Only an owner/);
  assert.throws(() => validateRoleChange({actorRole:"admin",currentRole:"owner",nextRole:"sales",ownerCount:2}), /Only an owner/);
});

test("only the final owner is protected from demotion", () => {
  assert.throws(() => validateRoleChange({actorRole:"owner",currentRole:"owner",nextRole:"admin",ownerCount:1}), /at least one owner/);
  assert.doesNotThrow(() => validateRoleChange({actorRole:"owner",currentRole:"owner",nextRole:"admin",ownerCount:2}));
});

test("admins can manage non-privileged roles", () => {
  assert.doesNotThrow(() => validateRoleChange({actorRole:"admin",currentRole:"sales",nextRole:"accountant",ownerCount:1}));
});
