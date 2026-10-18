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
  canProvisionAccounts,
  getRoleLevel,
  MAX_INVITER_LEVEL,
  normalizeRole,
  ROLE_HIERARCHY,
} from "./invitation-roles.ts";
// The canonical role contract. Imported (not copied) so the parity tests below
// FAIL on drift instead of silently agreeing with a stale copy.
import {
  APP_ROLES,
  getRoleLevel as backendGetRoleLevel,
  normalizeRole as backendNormalizeRole,
  ROLE_ALIASES as BACKEND_ROLE_ALIASES,
  ROLE_HIERARCHY as BACKEND_ROLE_HIERARCHY,
} from "../../../backend/src/auth/app-roles.ts";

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

// ===========================================================================
// F1133 — `university_bursar` alias drift (edge said 16, backend says 35)
// ===========================================================================
// The edge helper carried `university_bursar: 16` in ROLE_HIERARCHY but omitted
// the canonical alias (app-roles.ts:288 `university_bursar: APP_ROLES.BURSAR`).
// Because normalizeRole checks aliases FIRST, the backend resolves the role to
// `bursar` (35) and the 16 entry is dead there — but on the edge the raw 16 was
// read as real authority, so a finance-only bursar created by the bulk edges
// could then mint dean(20) / registrar(16) / department_chair(28) accounts.

Deno.test("F1133 REGRESSION: university_bursar normalises to bursar (level 35, not 16)", () => {
  assertEquals(normalizeRole("university_bursar"), "bursar");
  assertEquals(getRoleLevel("university_bursar"), 35);
});

Deno.test("F1133 REGRESSION: a university_bursar CANNOT mint academic leadership (dean/registrar/dept chair)", () => {
  // Pre-fix: inviterLevel 16 <= each target level -> ok:true (escalation).
  assertEquals(canInviteRole("university_bursar", "dean").ok, false);
  assertEquals(canInviteRole("university_bursar", "registrar").ok, false);
  assertEquals(canInviteRole("university_bursar", "department_chair").ok, false);
  assertEquals(canInviteRole("university_bursar", "hod").ok, false);
  // ...nor another university_bursar / vice_chancellor.
  assertEquals(canInviteRole("university_bursar", "vice_chancellor").ok, false);
  const res = canInviteRole("university_bursar", "principal");
  assertEquals(res.ok, false);
  assert(res.reason && res.reason.length > 0);
});

Deno.test("F1133 PRESERVATION: a university_bursar still provisions the accounts a bursar may (35+)", () => {
  assertEquals(canInviteRole("university_bursar", "teacher").ok, true);
  assertEquals(canInviteRole("university_bursar", "lecturer").ok, true);
  assertEquals(canInviteRole("university_bursar", "parent").ok, true);
  assertEquals(canInviteRole("university_bursar", "student").ok, true);
  // ...and is still an invitable target for leadership.
  assertEquals(canInviteRole("owner", "university_bursar").ok, true);
  assertEquals(canInviteRole("principal", "university_bursar").ok, true);
  // The plain `bursar` path is unchanged.
  assertEquals(canInviteRole("bursar", "teacher").ok, true);
  assertEquals(canInviteRole("bursar", "dean").ok, false);
});

// ---- parity with the canonical backend contract ---------------------------
// Generated from backend/src/auth/app-roles.ts rather than hand-maintained, so
// any future divergence (a new role, a new alias, a changed level) fails here.

Deno.test("F1133 PARITY: every backend alias resolves identically on the edge", () => {
  const aliases = Object.keys(BACKEND_ROLE_ALIASES);
  assert(aliases.length >= 8, `expected the backend alias map to be populated, got ${aliases.length}`);
  const drift = aliases.filter((a) => normalizeRole(a) !== BACKEND_ROLE_ALIASES[a]);
  assertEquals(
    drift,
    [],
    `alias drift vs app-roles.ts: ${
      drift.map((a) => `${a}: backend=${BACKEND_ROLE_ALIASES[a]} edge=${normalizeRole(a)}`).join(", ")
    }`,
  );
});

Deno.test("F1133 PARITY: every canonical role has the same effective level on both sides", () => {
  const roles = Object.values(APP_ROLES) as string[];
  assert(roles.length >= 55, `expected the full role catalogue, got ${roles.length}`);
  const drift = roles.filter((r) => getRoleLevel(r) !== backendGetRoleLevel(r));
  assertEquals(
    drift,
    [],
    `level drift vs app-roles.ts: ${
      drift.map((r) => `${r}: backend=${backendGetRoleLevel(r)} edge=${getRoleLevel(r)}`).join(", ")
    }`,
  );
  // Every canonical role must be recognised at all (Infinity = "invalid role",
  // which would make it impossible to bulk-create that account type).
  const unknown = roles.filter((r) => !Number.isFinite(getRoleLevel(r)));
  assertEquals(unknown, [], `roles unknown to the edge helper: ${unknown.join(", ")}`);
});

Deno.test("F1133 PARITY: the edge hierarchy table covers every backend hierarchy key", () => {
  const backendKeys = Object.keys(BACKEND_ROLE_HIERARCHY);
  assert(backendKeys.length >= 60, `expected a populated backend hierarchy, got ${backendKeys.length}`);
  const missing = backendKeys.filter((k) => !(k in ROLE_HIERARCHY));
  assertEquals(missing, [], `missing from the edge ROLE_HIERARCHY: ${missing.join(", ")}`);
  // transport_officer / maintenance_officer were the two absentees: unknown ->
  // Infinity -> "Invalid target role", so those staff accounts could not be
  // bulk-created at all.
  assertEquals(getRoleLevel("transport_officer"), 55);
  assertEquals(getRoleLevel("maintenance_officer"), 55);
  assertEquals(canInviteRole("admin", "transport_officer").ok, true);
  assertEquals(canInviteRole("admin", "maintenance_officer").ok, true);
  // ...and they still cannot invite (55 > the management ceiling).
  assertEquals(canInviteRole("transport_officer", "student").ok, false);
  assertEquals(canInviteRole("maintenance_officer", "student").ok, false);
  assertEquals(backendNormalizeRole("transport_officer"), "transport_officer");
});

// ===========================================================================
// F1134 — hierarchy level is not an account-provisioning capability
// ===========================================================================
// professor(35) === admin(35) and equal-level grants are allowed, so the
// level-only gate let a professor mint a tenant admin. vendor(1) ("metrics
// access, no school data") outranked everything and could mint an owner. The
// canonical backend gates every account/role write with an exact @Roles()
// allowlist — RolesGuard matches normalised roles exactly, no level widening —
// and `professor` appears in ZERO controller allowlists.

Deno.test("F1134 REGRESSION: a professor CANNOT mint a tenant admin (or any account)", () => {
  // Pre-fix: professor 35 <= MAX_INVITER_LEVEL 35, target admin 35 >= 35 -> ok.
  const res = canInviteRole("professor", "admin");
  assertEquals(res.ok, false);
  assert(res.reason && res.reason.length > 0);
  assertEquals(canInviteRole("professor", "school_admin").ok, false);
  assertEquals(canInviteRole("professor", "bursar").ok, false);
  assertEquals(canInviteRole("professor", "finance").ok, false);
  assertEquals(canInviteRole("professor", "exam_officer").ok, false);
  assertEquals(canInviteRole("professor", "professor").ok, false);
  // ...and not the weaker roles the level ceiling used to allow either.
  assertEquals(canInviteRole("professor", "lecturer").ok, false);
  assertEquals(canInviteRole("professor", "student").ok, false);
  assertEquals(canInviteRole("professor", "parent").ok, false);
});

Deno.test("F1134 REGRESSION: a vendor (platform metrics, no school data) CANNOT mint anyone", () => {
  // Pre-fix: vendor level 1 -> every target passed both gates.
  assert(getRoleLevel("vendor") < getRoleLevel("owner")); // still outranks
  assertEquals(canInviteRole("vendor", "owner").ok, false);
  assertEquals(canInviteRole("vendor", "platform_admin").ok, false);
  assertEquals(canInviteRole("vendor", "admin").ok, false);
  assertEquals(canInviteRole("vendor", "student").ok, false);
});

Deno.test("F1134 REGRESSION: co-curricular / welfare / liaison specialists CANNOT mint accounts", () => {
  // All sit <= 35 and so passed the level-only gate pre-fix.
  for (const role of [
    "senior_master",
    "games_master",
    "discipline_master",
    "industrial_liaison",
    "attachment_coordinator",
  ]) {
    assert(getRoleLevel(role) <= MAX_INVITER_LEVEL, `${role} must be inside the old level gate`);
    assertEquals(canInviteRole(role, "teacher").ok, false, `${role} must not mint a teacher`);
    assertEquals(canInviteRole(role, "admin").ok, false, `${role} must not mint an admin`);
    assertEquals(canInviteRole(role, "student").ok, false, `${role} must not mint a student`);
  }
});

Deno.test("F1134 PRESERVATION: every canonical account-provisioning role still works", () => {
  // Anchored on the backend's own account/role-writing allowlists:
  //   POST /users -> ADMIN; POST /user-roles -> ADMIN, PRINCIPAL, OWNER;
  //   POST /onboarding/invitations -> OWNER, PLATFORM_ADMIN;
  //   POST /students/create-with-profile -> ADMIN, PRINCIPAL, HOD.
  const allowed: Array<[string, string]> = [
    ["platform_admin", "owner"],
    ["platform_admin", "platform_admin"],
    ["owner", "admin"],
    ["owner", "teacher"],
    ["owner", "parent"],
    ["org_admin", "admin"],
    ["principal", "teacher"],
    ["principal", "admin"],
    ["deputy_principal", "teacher"],
    ["deputy_academics", "teacher"],
    ["director_of_studies", "teacher"],
    ["vice_chancellor", "registrar"],
    ["deputy_vice_chancellor", "dean"],
    ["registrar", "lecturer"],
    ["tvet_principal", "instructor"],
    ["tvet_deputy", "instructor"],
    ["tvet_registrar", "instructor"],
    ["dean", "lecturer"],
    ["associate_dean", "lecturer"],
    ["department_chair", "lecturer"],
    ["program_coordinator", "lecturer"],
    ["hod", "teacher"],
    ["hod_tvet", "instructor"],
    ["admin", "teacher"],
    ["admin", "student"],
    ["admin", "parent"],
    ["bursar", "parent"],
    ["finance", "parent"],
    ["exam_officer", "student"],
    // aliases must resolve into the capability set
    ["school_admin", "teacher"],
    ["school_owner", "admin"],
    ["super_admin", "owner"],
    ["headmaster", "teacher"],
    ["head_of_department", "teacher"],
    ["finance_officer", "parent"],
    ["accountant", "parent"],
    ["university_bursar", "teacher"],
    ["OWNER", "Teacher"], // case-insensitive
  ];
  assert(allowed.length >= 30, "preservation matrix must be non-empty");
  const denied = allowed.filter(([inviter, target]) => !canInviteRole(inviter, target).ok);
  assertEquals(
    denied,
    [],
    `legitimate provisioning was denied: ${
      denied.map(([i, t]) => `${i}->${t}: ${canInviteRole(i, t).reason}`).join(", ")
    }`,
  );
});

Deno.test("F1134 PRESERVATION: the hierarchy ceiling still applies INSIDE the capability set", () => {
  // The capability gate must not become a bypass of rule 1.
  assertEquals(canInviteRole("admin", "owner").ok, false);
  assertEquals(canInviteRole("admin", "platform_admin").ok, false);
  assertEquals(canInviteRole("owner", "platform_admin").ok, false);
  assertEquals(canInviteRole("hod", "principal").ok, false);
  assertEquals(canInviteRole("registrar", "owner").ok, false);
  assertEquals(canInviteRole("dean", "vice_chancellor").ok, false);
  // ...and unknown roles still fail closed.
  assertEquals(canInviteRole("admin", "superuser").ok, false);
  assertEquals(canInviteRole("not_a_role", "student").ok, false);
});

Deno.test("F1134: canProvisionAccounts is the capability predicate (alias-aware, fail-closed)", () => {
  assertEquals(canProvisionAccounts("admin"), true);
  assertEquals(canProvisionAccounts("school_admin"), true); // alias -> admin
  assertEquals(canProvisionAccounts("university_bursar"), true); // alias -> bursar
  assertEquals(canProvisionAccounts("owner"), true);
  assertEquals(canProvisionAccounts("professor"), false);
  assertEquals(canProvisionAccounts("vendor"), false);
  assertEquals(canProvisionAccounts("games_master"), false);
  assertEquals(canProvisionAccounts("teacher"), false);
  assertEquals(canProvisionAccounts("student"), false);
  assertEquals(canProvisionAccounts(null), false);
  assertEquals(canProvisionAccounts(undefined), false);
  assertEquals(canProvisionAccounts(""), false);
  assertEquals(canProvisionAccounts("not_a_role"), false);
});
