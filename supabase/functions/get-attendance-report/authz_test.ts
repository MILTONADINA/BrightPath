// Regression test for the get-attendance-report role-gate (R-edge dead-ui/HIGH):
// before the fix the runtime resolved privilege via profiles.select('role'), but
// `profiles` has NO `role` column — PostgREST returned error 42703 + data=null,
// so isReportPrivileged(undefined) was always false and EVERY caller (including
// legitimate admins/principals) got a 403. The whole attendance-report feature
// was dead. The fix reads roles from `user_roles` and gates via
// hasAttendanceReportPrivilege, which fails closed on query error / no roles.
//
// Run: deno test supabase/functions/get-attendance-report/authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  ATTENDANCE_REPORT_STAFF_ROLES,
  hasAttendanceReportPrivilege,
  hasAttendanceReportRole,
  hasOrganizationScopedAttendanceAccess,
  resolveSectionOrganizationId,
} from "./authz.ts";
import {
  getRoleLevel,
  MAX_INVITER_LEVEL,
} from "../_shared/invitation-roles.ts";

const ORG_A = "org-A-tagged";
const ORG_B = "org-B-tagged";
const TENANT = "tenant-tagged";

// Roles that RANK at or above the invitation ceiling (level <= 35) but hold NO
// attendance-reporting mandate. The pre-fix gate was
// `getRoleLevel(role) <= MAX_INVITER_LEVEL`, so every one of these read any
// class's roster names + per-student attendance history.
const RANKED_BUT_NOT_ATTENDANCE_ROLES = [
  // Money roles — fees/invoices/payments only, and they routinely hold student
  // and class identifiers from invoicing.
  "bursar",
  "finance",
  "finance_officer",
  "accountant",
  "university_bursar",
  // Platform roles with no school-data mandate.
  "vendor",
  "platform_admin",
  // Exam-only mandate.
  "exam_officer",
  // Individual academic (teaching tier) — own courses only.
  "professor",
  // Co-curricular / welfare / industry-liaison specialists.
  "games_master",
  "discipline_master",
  "industrial_liaison",
  "attachment_coordinator",
];

Deno.test("REGRESSION: rank is not a capability — ranked non-attendance roles are DENIED", () => {
  // This test previously asserted the OPPOSITE for finance/bursar/exam_officer:
  // it encoded the defect (a level<=35 gate) instead of the requirement. The
  // fixture list is the proof, not decoration — assert it is non-empty and that
  // every member really does out-rank the old ceiling, so the test cannot pass
  // vacuously or because a role was quietly renamed.
  assert(
    RANKED_BUT_NOT_ATTENDANCE_ROLES.length > 0,
    "fixture must be non-empty",
  );
  for (const role of RANKED_BUT_NOT_ATTENDANCE_ROLES) {
    assert(
      getRoleLevel(role) <= MAX_INVITER_LEVEL,
      `${role} must actually rank <= ${MAX_INVITER_LEVEL} for this to be a regression`,
    );
    assertEquals(
      hasAttendanceReportPrivilege([{ role }], false),
      false,
      `${role} ranks high but has no attendance mandate — must be denied`,
    );
    // And it must not slip past the organization gate either, in any org shape.
    assertEquals(
      hasOrganizationScopedAttendanceAccess(
        [{ role, organization_id: null }],
        ORG_A,
      ),
      false,
      `${role} must not read a roster tenant-wide (organization_id NULL)`,
    );
    assertEquals(
      hasOrganizationScopedAttendanceAccess(
        [{ role, organization_id: ORG_A }],
        ORG_A,
      ),
      false,
      `${role} must not read its own organization's roster either`,
    );
  }
});

Deno.test("REGRESSION: the gate is an allowlist, not a level comparison", () => {
  // Structural guard: no member of the allowlist may be justified by rank, and
  // the finance tier must never appear in it.
  assert(ATTENDANCE_REPORT_STAFF_ROLES.size > 0, "allowlist must be non-empty");
  for (const role of RANKED_BUT_NOT_ATTENDANCE_ROLES) {
    assertEquals(
      ATTENDANCE_REPORT_STAFF_ROLES.has(role),
      false,
      `${role} must not be in ATTENDANCE_REPORT_STAFF_ROLES`,
    );
  }
  // The teaching tier gets access only through a per-section assignment check,
  // never a blanket tenant-wide role grant.
  for (const role of ["teacher", "class_teacher", "lecturer", "instructor"]) {
    assertEquals(ATTENDANCE_REPORT_STAFF_ROLES.has(role), false);
    assertEquals(hasAttendanceReportRole(role), false);
  }
});

Deno.test("PRESERVATION: attendance-mandated leadership roles are allowed", () => {
  for (
    const role of [
      "admin",
      "school_admin", // alias -> admin
      "principal",
      "headmaster", // alias -> principal
      "deputy_principal",
      "deputy_academics",
      "director_of_studies",
      "senior_master",
      "owner",
      "school_owner", // alias -> owner
      "org_admin",
      "vice_chancellor",
      "deputy_vice_chancellor",
      "registrar",
      "tvet_principal",
      "tvet_deputy",
      "tvet_registrar",
    ]
  ) {
    assert(
      hasAttendanceReportPrivilege([{ role }], false),
      `${role} should be allowed`,
    );
    assert(
      hasAttendanceReportRole(role.toUpperCase()),
      `${role} must normalise case-insensitively`,
    );
  }
});

Deno.test("a caller holding multiple roles is allowed if ANY is privileged", () => {
  assert(
    hasAttendanceReportPrivilege(
      [{ role: "parent" }, { role: "principal" }],
      false,
    ),
    "principal among roles should grant access",
  );
});

Deno.test("end users / weak support / unknown roles are DENIED", () => {
  for (
    const role of [
      "student",
      "parent",
      "nurse",
      "librarian",
      "teacher",
      "security",
      "not_a_role",
      "",
    ]
  ) {
    assertEquals(
      hasAttendanceReportPrivilege([{ role }], false),
      false,
      `${role} must be denied`,
    );
  }
});

Deno.test("fail-closed: no roles in tenant -> denied", () => {
  assertEquals(hasAttendanceReportPrivilege([], false), false);
  assertEquals(hasAttendanceReportPrivilege(null, false), false);
  assertEquals(hasAttendanceReportPrivilege(undefined, false), false);
});

Deno.test("fail-closed: user_roles query errored -> denied even for admin", () => {
  // The old bug masqueraded as this: a DB error must NEVER fall through to allow,
  // and (the inverse of the old bug) a valid admin must NOT be silently blocked
  // unless the query genuinely errored.
  assertEquals(hasAttendanceReportPrivilege([{ role: "admin" }], true), false);
});

// ---------------------------------------------------------------------------
// Organization scope (R-edge HIGH cross-organization read). Pre-fix the gate saw
// only the role STRING, so an organization-A principal was authorized for an
// organization-B class section in the same tenant.
// ---------------------------------------------------------------------------

Deno.test("REGRESSION: an organization-A principal is DENIED an organization-B section", () => {
  assertEquals(
    hasOrganizationScopedAttendanceAccess(
      [{ role: "principal", organization_id: ORG_A }],
      ORG_B,
    ),
    false,
    "a role bound to organization A must not authorize organization B",
  );
  // Same for the other roles the capability gate admits. These MUST be roles
  // that pass the capability gate, otherwise this loop would assert `false` for
  // the wrong reason (role denial) and never exercise the organization gate.
  for (
    const role of [
      "admin",
      "school_admin",
      "principal",
      "registrar",
      "senior_master",
    ]
  ) {
    assert(
      hasAttendanceReportRole(role),
      `${role} must be capability-allowed for this to test the ORG gate`,
    );
    assertEquals(
      hasOrganizationScopedAttendanceAccess(
        [{ role, organization_id: ORG_A }],
        ORG_B,
      ),
      false,
      `${role}@orgA must not authorize orgB`,
    );
  }
});

Deno.test("REGRESSION: an org-bound role is denied when the section's organization is unprovable", () => {
  // No parent class / cross-tenant parent -> organization unresolved. "Unknown"
  // must never widen to "any organization".
  assertEquals(
    hasOrganizationScopedAttendanceAccess(
      [{ role: "principal", organization_id: ORG_A }],
      null,
    ),
    false,
  );
});

Deno.test("PRESERVATION: an organization-A principal still reads organization-A sections", () => {
  assertEquals(
    hasOrganizationScopedAttendanceAccess(
      [{ role: "principal", organization_id: ORG_A }],
      ORG_A,
    ),
    true,
  );
});

Deno.test("PRESERVATION: an explicitly tenant-wide role row keeps tenant-wide reach", () => {
  for (const organization_id of [null, undefined]) {
    assertEquals(
      hasOrganizationScopedAttendanceAccess(
        [{ role: "admin", organization_id }],
        ORG_B,
      ),
      true,
      "a role row with no organization binding is tenant-wide",
    );
    assertEquals(
      hasOrganizationScopedAttendanceAccess(
        [{ role: "admin", organization_id }],
        null,
      ),
      true,
      "tenant-wide roles also cover sections with no resolvable organization",
    );
  }
});

Deno.test("PRESERVATION: multi-organization staff are allowed exactly where they are bound", () => {
  const roles = [
    { role: "parent", organization_id: ORG_B },
    { role: "principal", organization_id: ORG_A },
  ];
  assertEquals(hasOrganizationScopedAttendanceAccess(roles, ORG_A), true);
  // The parent row must not lend organization B access to the principal.
  assertEquals(hasOrganizationScopedAttendanceAccess(roles, ORG_B), false);
});

Deno.test("non-privileged roles never pass the organization gate, even in the right org", () => {
  for (const role of ["student", "parent", "nurse", "teacher", "not_a_role"]) {
    assertEquals(
      hasOrganizationScopedAttendanceAccess(
        [{ role, organization_id: ORG_A }],
        ORG_A,
      ),
      false,
      `${role} must stay denied`,
    );
  }
  assertEquals(hasOrganizationScopedAttendanceAccess([], ORG_A), false);
  assertEquals(hasOrganizationScopedAttendanceAccess(null, ORG_A), false);
});

Deno.test("resolveSectionOrganizationId derives the organization from the parent class only", () => {
  // Object embed (runtime shape) and array embed (PostgREST type) both work.
  assertEquals(
    resolveSectionOrganizationId(
      {
        class_id: "class-tagged",
        classes: { organization_id: ORG_B, tenant_id: TENANT },
      },
      TENANT,
    ),
    ORG_B,
  );
  assertEquals(
    resolveSectionOrganizationId(
      {
        class_id: "class-tagged",
        classes: [{ organization_id: ORG_B, tenant_id: TENANT }],
      },
      TENANT,
    ),
    ORG_B,
  );
  // A parent class in ANOTHER tenant proves nothing (class_id is client-writable).
  assertEquals(
    resolveSectionOrganizationId(
      {
        class_id: "class-foreign",
        classes: { organization_id: ORG_B, tenant_id: "tenant-OTHER-tagged" },
      },
      TENANT,
    ),
    null,
  );
  // Sectionless / classless / empty inputs resolve to "unknown", not a value.
  assertEquals(
    resolveSectionOrganizationId({ class_id: null, classes: null }, TENANT),
    null,
  );
  assertEquals(resolveSectionOrganizationId(null, TENANT), null);
  assertEquals(
    resolveSectionOrganizationId({ classes: { organization_id: "" } }, TENANT),
    null,
  );
});
