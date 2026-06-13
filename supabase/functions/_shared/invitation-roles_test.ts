// Regression tests for R6-10 (privilege escalation) and R6-11 (cross-tenant
// account injection) in the *-invitation edge functions.
//
// R6-10: create-invitation / create-bulk-invitations fetched the inviter's
// role but never used it, so the arbitrary `role` from the request body was
// written straight into the invitation. Any tenant member (e.g. a teacher, or
// a self-onboarded account) could invite themselves as owner / platform_admin
// and accept it for a direct vertical privilege escalation. canInviteRole now
// gates the invitable role against the inviter's hierarchy level and fails
// closed.
//
// (R6-11 — body-supplied tenant_id override — is fixed in index.ts by deriving
// the tenant solely from the inviter profile; there is no body tenant_id to
// test here, but these role-gate tests guard the companion escalation path.)
//
// Run: deno test supabase/functions/_shared/invitation-roles_test.ts
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  canInviteRole,
  getRoleLevel,
  normalizeRole,
} from "./invitation-roles.ts";

// ---- R6-10: privilege escalation must be blocked --------------------------

Deno.test("R6-10: a teacher CANNOT invite an owner (escalation blocked)", () => {
  const res = canInviteRole("teacher", "owner");
  assertEquals(res.ok, false);
  assert(res.reason && res.reason.length > 0);
});

Deno.test("R6-10: a teacher CANNOT invite a platform_admin (escalation blocked)", () => {
  const res = canInviteRole("teacher", "platform_admin");
  assertEquals(res.ok, false);
});

Deno.test("R6-10: a self-onboarded parent/student CANNOT invite anyone", () => {
  assertEquals(canInviteRole("parent", "teacher").ok, false);
  assertEquals(canInviteRole("student", "student").ok, false);
  assertEquals(canInviteRole("parent", "owner").ok, false);
});

Deno.test("R6-10: support staff below management tier CANNOT invite", () => {
  // nurse(50), security(60), librarian(50) are all weaker than admin(35).
  assertEquals(canInviteRole("nurse", "teacher").ok, false);
  assertEquals(canInviteRole("security", "parent").ok, false);
  assertEquals(canInviteRole("librarian", "student").ok, false);
});

Deno.test("R6-10: an admin CANNOT invite an owner or platform_admin (higher authority)", () => {
  assertEquals(canInviteRole("admin", "owner").ok, false);
  assertEquals(canInviteRole("admin", "platform_admin").ok, false);
});

Deno.test("R6-10: an owner CANNOT invite a platform_admin (above their own level)", () => {
  assertEquals(canInviteRole("owner", "platform_admin").ok, false);
});

// ---- legitimate invitations still succeed ---------------------------------

Deno.test("R6-10: an owner CAN invite an admin / teacher / parent (equal-or-lower authority)", () => {
  assertEquals(canInviteRole("owner", "admin").ok, true);
  assertEquals(canInviteRole("owner", "teacher").ok, true);
  assertEquals(canInviteRole("owner", "parent").ok, true);
  assertEquals(canInviteRole("owner", "owner").ok, true); // same level allowed
});

Deno.test("R6-10: a platform_admin CAN invite an owner and a platform_admin", () => {
  assertEquals(canInviteRole("platform_admin", "owner").ok, true);
  assertEquals(canInviteRole("platform_admin", "platform_admin").ok, true);
});

Deno.test("R6-10: a principal CAN invite a teacher", () => {
  assertEquals(canInviteRole("principal", "teacher").ok, true);
});

// ---- fail closed on unknown / malformed roles -----------------------------

Deno.test("R6-10: unknown target role is rejected (fail closed)", () => {
  assertEquals(canInviteRole("owner", "superuser").ok, false);
  assertEquals(canInviteRole("owner", "").ok, false);
});

Deno.test("R6-10: missing/unknown inviter role is rejected (fail closed)", () => {
  assertEquals(canInviteRole(null, "teacher").ok, false);
  assertEquals(canInviteRole(undefined, "teacher").ok, false);
  assertEquals(canInviteRole("not_a_role", "teacher").ok, false);
});

// ---- aliases resolve to canonical roles -----------------------------------

Deno.test("R6-10: role aliases are honored (school_owner ~ owner, super_admin ~ platform_admin)", () => {
  // school_admin -> admin (35) cannot invite owner.
  assertEquals(canInviteRole("school_admin", "owner").ok, false);
  // super_admin -> platform_admin (5) CAN invite owner.
  assertEquals(canInviteRole("super_admin", "owner").ok, true);
  // case-insensitive
  assertEquals(canInviteRole("OWNER", "Teacher").ok, true);
});

// ---- helper unit checks ---------------------------------------------------

Deno.test("getRoleLevel / normalizeRole sanity", () => {
  assertEquals(normalizeRole("platform_admin"), "platform_admin");
  assertEquals(normalizeRole("school_owner"), "owner");
  assertEquals(normalizeRole("nonexistent"), null);
  assert(getRoleLevel("owner") < getRoleLevel("teacher"));
  assertEquals(getRoleLevel("nonexistent"), Infinity);
});
