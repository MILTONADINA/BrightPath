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
  REPORT_CARD_STAFF_ROLES,
} from "./report-card-authz.ts";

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
      hasReportCardStaffAccess([{ role }]),
      false,
      `${role} must not read student report cards`,
    );
  }
});

Deno.test("REGRESSION: a finance role cannot ride along on an unrelated weak role", () => {
  assertEquals(
    hasReportCardStaffAccess([{ role: "bursar" }, { role: "librarian" }]),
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
      hasReportCardStaffAccess([{ role }]),
      true,
      `${role} must keep report-card access`,
    );
  }
});

Deno.test("PRESERVATION: a caller passes on ANY one academic role among several", () => {
  assertEquals(
    hasReportCardStaffAccess([
      { role: "parent" },
      { role: "bursar" },
      { role: "principal" },
    ]),
    true,
  );
});

Deno.test("fail-closed: no roles, null rows, unknown roles are denied (ownership gate decides)", () => {
  assertEquals(hasReportCardStaffAccess([]), false);
  assertEquals(hasReportCardStaffAccess(null), false);
  // A swallowed supabase-js error resolves as data: null.
  assertEquals(hasReportCardStaffAccess(undefined), false);
  for (const role of ["", "not_a_role", null, undefined]) {
    assertEquals(hasReportCardStaffAccess([{ role }]), false, `${role} denied`);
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
      hasReportCardStaffAccess([{ role }]),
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
