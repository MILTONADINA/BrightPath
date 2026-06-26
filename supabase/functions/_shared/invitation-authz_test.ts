// Regression tests for the create-bulk-invitations role gate (R-edge dead-ui /
// MED). The runtime previously read a non-existent `profiles.role` column, so it
// returned 400 'No tenant context' for every request and, even past that, gated
// invites on an `undefined` role (fail-closed -> all invites denied). The fix
// resolves roles from `user_roles` and allows an invite when ANY held role may
// grant the target role. canAnyRoleInvite is the pure gate the runtime enforces.
//
// Run: deno test supabase/functions/_shared/invitation-authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { canAnyRoleInvite } from "./invitation-authz.ts";

// ---- fail closed on query error / no roles --------------------------------

Deno.test("fails closed when the user_roles query errored", () => {
  const res = canAnyRoleInvite([{ role: "owner" }], "teacher", true);
  assertEquals(res.ok, false);
  assert(res.reason && res.reason.length > 0);
});

Deno.test("fails closed when the caller holds no roles", () => {
  assertEquals(canAnyRoleInvite([], "teacher", false).ok, false);
  assertEquals(canAnyRoleInvite(null, "teacher", false).ok, false);
  assertEquals(canAnyRoleInvite(undefined, "teacher", false).ok, false);
});

// ---- single role: equivalent to canInviteRole -----------------------------

Deno.test("a sole owner role CAN invite an admin/teacher/parent", () => {
  assertEquals(canAnyRoleInvite([{ role: "owner" }], "admin", false).ok, true);
  assertEquals(canAnyRoleInvite([{ role: "owner" }], "teacher", false).ok, true);
  assertEquals(canAnyRoleInvite([{ role: "owner" }], "parent", false).ok, true);
});

Deno.test("a sole teacher role CANNOT invite an owner (escalation blocked)", () => {
  assertEquals(canAnyRoleInvite([{ role: "teacher" }], "owner", false).ok, false);
});

// ---- multiple roles: most-privileged role wins ----------------------------

Deno.test("a caller holding teacher AND admin CAN invite a teacher via the admin role", () => {
  const res = canAnyRoleInvite([{ role: "teacher" }, { role: "admin" }], "teacher", false);
  assertEquals(res.ok, true);
});

Deno.test("multiple weak roles still cannot escalate (parent + student cannot invite anyone)", () => {
  assertEquals(
    canAnyRoleInvite([{ role: "parent" }, { role: "student" }], "teacher", false).ok,
    false,
  );
});

Deno.test("admin role cannot grant owner even alongside another management role", () => {
  // admin(35) and exam_officer(35) are both below owner(10) authority.
  assertEquals(
    canAnyRoleInvite([{ role: "admin" }, { role: "exam_officer" }], "owner", false).ok,
    false,
  );
});

// ---- unknown target role still rejected -----------------------------------

Deno.test("unknown target role is rejected even for an owner", () => {
  assertEquals(canAnyRoleInvite([{ role: "owner" }], "superuser", false).ok, false);
});
