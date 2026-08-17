// Regression + preservation battery for the report-card staff capability.
//
// PRE-FIX BUG (F1176): index.ts gated with `if (!anyRolePrivileged(callerRoles))`,
// i.e. `getRoleLevel(role) <= MAX_INVITER_LEVEL (35)`. That is the INVITATION
// rank, not an academic-records capability, so `bursar: 35`, `finance: 35`,
// `university_bursar` (aliases to bursar), `accountant`/`finance_officer` and even
// `vendor: 1` skipped the ownership gate and could read any tenant student's
// name, admission number, grades and remarks by studentId.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/generate-report-card/report-card-authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { getRoleLevel, MAX_INVITER_LEVEL } from "../_shared/invitation-roles.ts";
import {
  hasReportCardStaffAccess,
  organizationScope,
  REPORT_CARD_STAFF_ROLES,
} from "./report-card-authz.ts";

// Two schools inside ONE tenant (tenants.max_schools > 1, parent/child orgs).
const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const SCHOOL_B = "22222222-2222-4222-8222-222222222222";

// Money / platform roles that the old rank predicate wrongly admitted.
const NON_ACADEMIC_RANKED_ROLES = [
  "bursar",
  "finance",
  "university_bursar",
  "finance_officer",
  "accountant",
  "vendor",
  "professor",
  "games_master",
  "discipline_master",
  "industrial_liaison",
  "attachment_coordinator",
];

Deno.test("REGRESSION: finance-tier and other non-academic roles are DENIED report cards", () => {
  assert(NON_ACADEMIC_RANKED_ROLES.length > 0, "fixture list must be non-empty");
  for (const role of NON_ACADEMIC_RANKED_ROLES) {
    // Prove the premise of the bug: each of these DID pass the old rank gate.
    assert(
      getRoleLevel(role) <= MAX_INVITER_LEVEL,
      `${role} must sit at/above the old invitation rank for this test to be meaningful`,
    );
    assertEquals(
      hasReportCardStaffAccess([{ role }], SCHOOL_A),
      false,
      `${role} must not read student report cards`,
    );
  }
});

Deno.test("REGRESSION: a finance role cannot ride along on an unrelated weak role", () => {
  assertEquals(
    hasReportCardStaffAccess(
      [{ role: "bursar" }, { role: "librarian" }],
      SCHOOL_A,
    ),
    false,
  );
});

Deno.test("PRESERVATION: academic leadership still reads report cards, aliases included", () => {
  const allowed = [
    "admin",
    "school_admin", // alias -> admin
    "principal",
    "headmaster", // alias -> principal
    "head_teacher", // alias -> principal
    "deputy_principal",
    "director_of_studies",
    "exam_officer",
    "registrar",
    "tvet_principal",
    "tvet_registrar",
    "vice_chancellor",
    "dean",
    "department_chair",
    "hod",
    "head_of_department", // alias -> hod
    "owner",
    "school_owner", // alias -> owner
    "org_admin",
    "ADMIN", // case-insensitive
    " principal ", // whitespace-tolerant
  ];
  assert(allowed.length > 0, "fixture list must be non-empty");
  for (const role of allowed) {
    assertEquals(
      hasReportCardStaffAccess([{ role }], SCHOOL_A),
      true,
      `${role} must keep report-card access`,
    );
  }
});

Deno.test("PRESERVATION: a caller passes on ANY one academic role among several", () => {
  assertEquals(
    hasReportCardStaffAccess(
      [{ role: "parent" }, { role: "bursar" }, { role: "principal" }],
      SCHOOL_A,
    ),
    true,
  );
});

Deno.test("fail-closed: no roles, null rows, unknown roles are denied (ownership gate decides)", () => {
  assertEquals(hasReportCardStaffAccess([], SCHOOL_A), false);
  assertEquals(hasReportCardStaffAccess(null, SCHOOL_A), false);
  // A swallowed supabase-js error resolves as data: null.
  assertEquals(hasReportCardStaffAccess(undefined, SCHOOL_A), false);
  for (const role of ["", "not_a_role", null, undefined]) {
    assertEquals(hasReportCardStaffAccess([{ role }], SCHOOL_A), false, `${role} denied`);
  }
});

Deno.test("end users and support staff stay denied (unchanged behaviour)", () => {
  for (
    const role of [
      "student",
      "parent",
      "nurse",
      "librarian",
      "security",
      "teacher",
      "class_teacher",
      "lecturer",
      "platform_admin",
    ]
  ) {
    assertEquals(
      hasReportCardStaffAccess([{ role }], SCHOOL_A),
      false,
      `${role} must not have blanket report-card access`,
    );
  }
});

Deno.test("the allowlist itself contains no money/platform role", () => {
  assert(REPORT_CARD_STAFF_ROLES.size > 0, "allowlist must be non-empty");
  for (const role of ["bursar", "finance", "vendor", "platform_admin", "teacher"]) {
    assertEquals(
      REPORT_CARD_STAFF_ROLES.has(role),
      false,
      `${role} must not be in REPORT_CARD_STAFF_ROLES`,
    );
  }
  // The canonical staff roles of GET /report-cards/student/:studentId are present.
  for (const role of ["admin", "principal"]) {
    assertEquals(REPORT_CARD_STAFF_ROLES.has(role), true);
  }
});

// ---------------------------------------------------------------------------
// CROSS-ORGANIZATION leak (the defect this file's second argument closes).
//
// The allowlist above is a set of role STRINGS, but `user_roles` rows are
// organization-scoped: staff provisioning writes `organization_id:
// organization.id` (misc-staff-profile-provisioning.helper.ts,
// principal-hod-assignment.helper.ts) and the column has existed in production
// since 20260504000001_rename_user_roles_school_id_to_organization_id. One tenant
// holds many schools, so before the fix a school-A principal / dean / hod /
// registrar passed the string check and pulled a school-B student's grades.
// Every test below FAILS against the org-blind one-argument predicate.
// ---------------------------------------------------------------------------

Deno.test("REGRESSION: every academic role bound to school A is DENIED a school-B student", () => {
  const staffRoles = [...REPORT_CARD_STAFF_ROLES];
  assert(staffRoles.length > 0, "allowlist must be non-empty");
  for (const role of staffRoles) {
    // Premise of the bug: the role string alone is on the allowlist, so the
    // org-blind predicate admitted it.
    assertEquals(
      hasReportCardStaffAccess([{ role }], SCHOOL_B),
      true,
      `${role} must be a tenant-wide-capable role for this test to be meaningful`,
    );
    assertEquals(
      hasReportCardStaffAccess(
        [{ role, organization_id: SCHOOL_A }],
        SCHOOL_B,
      ),
      false,
      `${role} bound to school A must not read a school-B student's report card`,
    );
  }
});

Deno.test("REGRESSION: capability and organization scope must come from the SAME role row", () => {
  // A school-A principal plus a school-B bursar: neither row alone authorizes a
  // school-B student, and they must not be combined into one.
  assertEquals(
    hasReportCardStaffAccess(
      [
        { role: "principal", organization_id: SCHOOL_A },
        { role: "bursar", organization_id: SCHOOL_B },
      ],
      SCHOOL_B,
    ),
    false,
  );
  // A tenant-wide row for a NON-academic role must not lend tenant-wide reach to
  // the school-A academic row.
  assertEquals(
    hasReportCardStaffAccess(
      [
        { role: "principal", organization_id: SCHOOL_A },
        { role: "bursar", organization_id: null },
      ],
      SCHOOL_B,
    ),
    false,
  );
});

Deno.test("REGRESSION: an org-bound academic role is denied when the student's school is unproven", () => {
  // students.organization_id is NOT NULL in the baseline DDL, but the code must
  // fail closed without relying on that constraint (42 migrations unapplied).
  for (const studentOrg of [null, undefined, "", "   "]) {
    assertEquals(
      hasReportCardStaffAccess(
        [{ role: "principal", organization_id: SCHOOL_A }],
        studentOrg,
      ),
      false,
      `unresolved student organization (${JSON.stringify(studentOrg)}) must deny an org-bound role`,
    );
  }
});

Deno.test("PRESERVATION: an academic role bound to the student's OWN school still succeeds", () => {
  const staffRoles = [...REPORT_CARD_STAFF_ROLES];
  assert(staffRoles.length > 0, "allowlist must be non-empty");
  for (const role of staffRoles) {
    assertEquals(
      hasReportCardStaffAccess(
        [{ role, organization_id: SCHOOL_A }],
        SCHOOL_A,
      ),
      true,
      `${role} of school A must keep access to its own school's students`,
    );
  }
  // Aliases and untrimmed ids keep working on the same-school path.
  assertEquals(
    hasReportCardStaffAccess(
      [{ role: "head_teacher", organization_id: ` ${SCHOOL_A} ` }],
      SCHOOL_A,
    ),
    true,
  );
});

Deno.test("PRESERVATION: a tenant-wide role row (organization_id NULL) keeps tenant-wide reach", () => {
  // organization-init.steps.ts writes owner / school_admin with NO organization
  // binding. Treating a NULL scope as "no school" would lock every tenant owner
  // out of every report card.
  for (const scope of [null, undefined, "", "  "]) {
    for (const role of ["owner", "school_admin", "principal", "registrar"]) {
      assertEquals(
        hasReportCardStaffAccess(
          [{ role, organization_id: scope }],
          SCHOOL_B,
        ),
        true,
        `tenant-wide ${role} (scope ${JSON.stringify(scope)}) must reach any school in the tenant`,
      );
    }
  }
});

Deno.test("PRESERVATION: a multi-school principal reaches each school they are bound to", () => {
  const rows = [
    { role: "principal", organization_id: SCHOOL_A },
    { role: "dean", organization_id: SCHOOL_B },
  ];
  assertEquals(hasReportCardStaffAccess(rows, SCHOOL_A), true);
  assertEquals(hasReportCardStaffAccess(rows, SCHOOL_B), true);
  assertEquals(
    hasReportCardStaffAccess(rows, "33333333-3333-4333-8333-333333333333"),
    false,
    "a third school neither row is bound to stays denied",
  );
});

Deno.test("PRESERVATION: matching organization does NOT rescue a non-academic role", () => {
  for (const role of NON_ACADEMIC_RANKED_ROLES) {
    assertEquals(
      hasReportCardStaffAccess(
        [{ role, organization_id: SCHOOL_A }],
        SCHOOL_A,
      ),
      false,
      `${role} must stay denied even in the student's own school`,
    );
  }
});

Deno.test("organizationScope: only a non-empty string proves a scope", () => {
  assertEquals(organizationScope(SCHOOL_A), SCHOOL_A);
  assertEquals(organizationScope(` ${SCHOOL_A} `), SCHOOL_A);
  for (const value of [null, undefined, "", "   ", 42, {}, [], true]) {
    assertEquals(
      organizationScope(value),
      null,
      `${JSON.stringify(value)} must not prove an organization scope`,
    );
  }
});
