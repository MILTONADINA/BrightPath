// INV-CONTRACT-006 + INV-CONTRACT-005 regression: the edge report-card gate must
// mirror the canonical route, not a set of its own.
//
// THE BUG (F1152): generate-report-card gated on REPORT_CARD_STAFF_ROLES — the
// BROAD "academic records staff" set that generate-pdf-report (institution
// reports) and get-class-performance also use. The canonical route is
//
//   backend/src/academic/report-cards/report-cards.controller.ts
//   @Get('student/:studentId')
//   @Roles(TEACHER, ADMIN, SCHOOL_ADMIN, PRINCIPAL, PARENT, STUDENT)
//   @UseGuards(ParentChildGuard)
//
// and RolesGuard matches normalised roles EXACTLY (no hierarchy widening). So
// the two implementations of one rule disagreed in BOTH directions:
//   * an `owner` (tenant-wide) or a same-school `hod` / `registrar` / `dean` /
//     `exam_officer` pulled any student's name, admission number, marks and
//     remarks through the edge that the API refuses them;
//   * a `teacher` — squarely inside the canonical allowlist — was refused their
//     own pupil's report card.
//
// THE FIX: a route-specific mirror, REPORT_CARD_ROUTE_STAFF_ROLES, with the same
// same-row organization scoping. The broad set is untouched: its other three
// consumers answer different canonical routes.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/generate-report-card/route-parity_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  hasReportCardOwnershipRole,
  hasReportCardRouteStaffAccess,
  hasReportCardStaffAccess,
  REPORT_CARD_ROUTE_STAFF_ROLES,
} from "./report-card-authz.ts";

const SCHOOL_A = "org-a-report-card-parity";
const SCHOOL_B = "org-b-report-card-parity";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

/** The staff half of the canonical @Roles() allowlist, post-normalizeRole. */
const CANONICAL_STAFF = ["teacher", "admin", "principal"];

Deno.test("REGRESSION: noncanonical staff roles are refused the report card", () => {
  for (
    const role of [
      "owner",
      "school_owner", // alias -> owner
      "org_admin",
      "hod",
      "head_of_department", // alias -> hod
      "dean",
      "registrar",
      "exam_officer",
      "deputy_principal",
      "director_of_studies",
      "vice_chancellor",
      "tvet_registrar",
      "program_coordinator",
    ]
  ) {
    // Even tenant-wide — the strongest scope there is — the canonical route
    // rejects the role, so the edge must too.
    assertEquals(
      hasReportCardRouteStaffAccess(
        [{ role, organization_id: null }],
        SCHOOL_A,
      ),
      false,
      `${role} is not in the canonical @Roles() allowlist for this route`,
    );
    // …and the same role in the student's own school is still refused.
    assertEquals(
      hasReportCardRouteStaffAccess(
        [{ role, organization_id: SCHOOL_A }],
        SCHOOL_A,
      ),
      false,
      `${role} bound to the student's school is still not canonical`,
    );
  }
});

Deno.test("REGRESSION: a canonical teacher is no longer refused", () => {
  assertEquals(
    hasReportCardRouteStaffAccess(
      [{ role: "teacher", organization_id: SCHOOL_A }],
      SCHOOL_A,
    ),
    true,
  );
  // class_teacher implies teacher in the backend (ROLE_IMPLICATIONS).
  assertEquals(
    hasReportCardRouteStaffAccess(
      [{ role: "class_teacher", organization_id: SCHOOL_A }],
      SCHOOL_A,
    ),
    true,
  );
});

Deno.test("PRESERVATION: the canonical staff roles all still pass", () => {
  for (const role of [...CANONICAL_STAFF, "school_admin", "head_teacher"]) {
    assertEquals(
      hasReportCardRouteStaffAccess(
        [{ role, organization_id: null }],
        SCHOOL_A,
      ),
      true,
      `${role} is canonical for GET /report-cards/student/:studentId`,
    );
  }
});

Deno.test("PRESERVATION: INV-TENANCY-002 scoping survives the narrower set", () => {
  // A school-A teacher must not reach a school-B student.
  assertEquals(
    hasReportCardRouteStaffAccess(
      [{ role: "teacher", organization_id: SCHOOL_A }],
      SCHOOL_B,
    ),
    false,
  );
  // Capability and scope must come from the SAME row: a school-B `hod` row does
  // not lend school B to a school-A teacher row.
  assertEquals(
    hasReportCardRouteStaffAccess(
      [
        { role: "teacher", organization_id: SCHOOL_A },
        { role: "hod", organization_id: SCHOOL_B },
      ],
      SCHOOL_B,
    ),
    false,
  );
  // An org-bound role is denied when the student's school is unproven.
  assertEquals(
    hasReportCardRouteStaffAccess(
      [{ role: "admin", organization_id: SCHOOL_A }],
      null,
    ),
    false,
  );
});

Deno.test("fail-closed: no roles / null rows / unknown roles are denied", () => {
  assertEquals(hasReportCardRouteStaffAccess(null, SCHOOL_A), false);
  assertEquals(hasReportCardRouteStaffAccess(undefined, SCHOOL_A), false);
  assertEquals(hasReportCardRouteStaffAccess([], SCHOOL_A), false);
  assertEquals(
    hasReportCardRouteStaffAccess([{ role: null }], SCHOOL_A),
    false,
  );
  for (
    const role of [
      "bursar",
      "finance",
      "vendor",
      "platform_admin",
      "parent",
      "student",
    ]
  ) {
    assertEquals(
      hasReportCardRouteStaffAccess(
        [{ role, organization_id: null }],
        SCHOOL_A,
      ),
      false,
      role,
    );
  }
});

Deno.test("ownership relationships do not substitute for parent/student capability", () => {
  assertEquals(
    hasReportCardOwnershipRole([{ role: "finance" }], "parent"),
    false,
  );
  assertEquals(
    hasReportCardOwnershipRole([{ role: "unknown" }], "student"),
    false,
  );
  assertEquals(
    hasReportCardOwnershipRole([{ role: "PARENT" }], "parent"),
    true,
  );
  assertEquals(
    hasReportCardOwnershipRole([{ role: "student" }], "student"),
    true,
  );
  assert(
    src.includes(
      'hasReportCardOwnershipRole(callerRoles, "student")',
    ) && src.includes('hasReportCardOwnershipRole(callerRoles, "parent")'),
    "self and guardian fallbacks must retain the canonical role half",
  );
});

Deno.test("the broad academic-records set is NOT collapsed into the route set", () => {
  // generate-pdf-report / get-class-performance / generate-student-report answer
  // different canonical routes and keep the wider set. Narrowing the shared
  // export instead of adding a route-specific one would have silently revoked
  // institution reports for every registrar and dean.
  assertEquals(
    hasReportCardStaffAccess(
      [{ role: "registrar", organization_id: null }],
      SCHOOL_A,
    ),
    true,
  );
  assertEquals(
    hasReportCardStaffAccess(
      [{ role: "hod", organization_id: SCHOOL_A }],
      SCHOOL_A,
    ),
    true,
  );
  assert(
    !REPORT_CARD_ROUTE_STAFF_ROLES.has("registrar") &&
      !REPORT_CARD_ROUTE_STAFF_ROLES.has("hod"),
    "the route set must stay the canonical allowlist",
  );
});

Deno.test("WIRING: generate-report-card gates on the route-specific mirror", () => {
  assert(
    /if \(!hasReportCardRouteStaffAccess\(callerRoles, studentOrganizationId\)\)/
      .test(src),
    "the report-card handler must use the canonical-route gate",
  );
  const code = src.split("\n").filter((line) => !line.trim().startsWith("//"))
    .join("\n");
  assert(
    !/hasReportCardStaffAccess\(/.test(code),
    "the broad academic-records gate must not decide this route",
  );
});
