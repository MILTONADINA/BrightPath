import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canAnyRoleInvite } from "./invitation-authz.ts";
import { canInviteRole } from "./invitation-roles.ts";

/**
 * The invitation gate is a CAPABILITY set, not a monotone function of hierarchy
 * level. Collapsing a caller's roles to the numerically strongest one therefore
 * hides the role that actually carries the capability.
 *
 * This is not hypothetical: bulk-create-users and bulk-import-execute both did
 * `roles.reduce(lowest level wins)` and passed that single role to the gate. A
 * tenant admin who also holds games_master — routine in a school — was judged as
 * the sports role and hard-403'd out of both endpoints, and a same-level tie made
 * the outcome depend on whichever row PostgREST returned first.
 */
Deno.test("a permitting role wins even when a non-provisioning role ranks higher", () => {
  // Each of these pairs contains `admin`/`bursar`, which may provision.
  const pairs = [
    ["games_master", "admin"],
    ["senior_master", "admin"],
    ["industrial_liaison", "admin"],
    ["discipline_master", "bursar"],
    ["vendor", "admin"],
    ["professor", "admin"],
  ];
  for (const roles of pairs) {
    const rows = roles.map((role) => ({ role }));
    const gate = canAnyRoleInvite(rows, "student", false);
    assert(
      gate.ok,
      `roles ${JSON.stringify(roles)} must be permitted to create a student, got: ${gate.reason}`,
    );
  }
});

Deno.test("order of the caller's role rows cannot change the outcome", () => {
  // A same-level tie previously made the verdict depend on PostgREST row order.
  const forward = canAnyRoleInvite(
    [{ role: "professor" }, { role: "admin" }],
    "student",
    false,
  );
  const reverse = canAnyRoleInvite(
    [{ role: "admin" }, { role: "professor" }],
    "student",
    false,
  );
  assertEquals(forward.ok, reverse.ok);
  assert(forward.ok);
});

Deno.test("PRESERVATION: a caller holding only non-provisioning roles is still denied", () => {
  for (const role of ["games_master", "vendor", "student", "parent"]) {
    const gate = canAnyRoleInvite([{ role }], "student", false);
    assert(!gate.ok, `${role} alone must NOT be able to provision accounts`);
  }
});

Deno.test("PRESERVATION: a failed role query fails CLOSED, never open", () => {
  const gate = canAnyRoleInvite([{ role: "admin" }], "student", true);
  assert(!gate.ok, "an errored role lookup must not authorize anything");
});

Deno.test("PRESERVATION: no roles at all is denied", () => {
  assert(!canAnyRoleInvite([], "student", false).ok);
  assert(!canAnyRoleInvite(null, "student", false).ok);
});

Deno.test("the single-role gate is unchanged for callers with exactly one role", () => {
  // canAnyRoleInvite must agree with canInviteRole on the single-role case, so
  // the multi-role fix cannot have shifted the baseline contract.
  for (const role of ["admin", "bursar", "games_master", "vendor", "parent"]) {
    assertEquals(
      canAnyRoleInvite([{ role }], "student", false).ok,
      canInviteRole(role, "student").ok,
      `single-role verdict drifted for ${role}`,
    );
  }
});

/**
 * The level comparison in canInviteRole permits EQUAL levels, and finance and
 * academic-unit roles share level 35 with `admin`. So `bursar -> admin`,
 * `finance -> admin`, `exam_officer -> admin`, `hod -> admin`, `dean -> admin`
 * and `registrar -> admin` all passed: a finance-only account could mint a
 * full-control tenant admin and escalate itself sideways. The canonical backend
 * gates POST /users with @Roles(ADMIN) and POST /user-roles with
 * @Roles(ADMIN, PRINCIPAL, OWNER) and does no hierarchy widening, so the edge
 * gate must match that allowlist rather than a numeric tie.
 */
Deno.test("REGRESSION: an ordinary-account provisioner cannot mint an administrator", () => {
  const sameLevelButNotAdminGranting = [
    "bursar",
    "finance",
    "exam_officer",
    "hod",
    "dean",
    "department_chair",
    "program_coordinator",
    "registrar",
    "tvet_registrar",
  ];
  for (const inviter of sameLevelButNotAdminGranting) {
    for (const target of ["admin", "school_admin", "principal", "owner"]) {
      const gate = canInviteRole(inviter, target);
      assert(
        !gate.ok,
        `${inviter} must NOT be able to grant ${target} (got ok:true)`,
      );
    }
  }
});

Deno.test("PRESERVATION: the admin-granting roles still grant administrators", () => {
  for (const inviter of ["owner", "platform_admin", "org_admin", "admin", "principal"]) {
    const gate = canInviteRole(inviter, "admin");
    assert(gate.ok, `${inviter} must still be able to grant admin: ${gate.reason}`);
  }
});

Deno.test("PRESERVATION: ordinary provisioning is untouched for non-admin targets", () => {
  // The whole point of ACCOUNT_PROVISIONING_ROLES is that these roles create
  // ordinary accounts; narrowing admin-granting must not break that.
  for (const inviter of ["bursar", "finance", "exam_officer", "hod", "dean", "registrar"]) {
    for (const target of ["teacher", "student", "parent"]) {
      const gate = canInviteRole(inviter, target);
      assert(gate.ok, `${inviter} must still grant ${target}: ${gate.reason}`);
    }
  }
});
