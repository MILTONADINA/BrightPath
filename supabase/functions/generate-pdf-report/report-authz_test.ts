import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  academicReportScope,
  attendanceReportScope,
  financeReportScope,
  hasAcademicReportAccess,
  hasFinanceReportAccess,
} from "./report-authz.ts";
import { anyRolePrivileged } from "./report-projection.ts";

/**
 * generate-pdf-report gated the full student roster, tenant-wide grades and the
 * fee/financial reports on ONE check: `getRoleLevel(role) <= MAX_INVITER_LEVEL`
 * (35). A hierarchy level is a ranking, not a capability.
 *
 * This is the third sibling of a defect fixed twice already — the attendance
 * branch of this very file abandoned the rank gate with a comment naming the
 * leak, and round 116 replaced it in get-class-performance and
 * generate-student-report. This module owns isReportPrivileged, which is
 * exactly why it was the one missed.
 */
const ORG = "org-a";

Deno.test("the rank gate admits roles no report should reach", () => {
  // Documents WHY the coarse gate cannot be the authorization: every one of
  // these passes it.
  for (const role of ["bursar", "finance", "vendor", "professor"]) {
    assert(
      anyRolePrivileged([{ role }]),
      `${role} passes the rank gate — which is the point`,
    );
  }
});

Deno.test("REGRESSION: report capabilities carry the same-row organization scope", () => {
  assertEquals(
    financeReportScope([
      { role: "bursar", organization_id: "org-b" },
      // A tenant-wide academic role must not lend its scope to the bursar.
      { role: "dean", organization_id: null },
    ]),
    { tenantWide: false, organizationIds: ["org-b"] },
  );
  assertEquals(
    academicReportScope([
      { role: "principal", organization_id: "org-b" },
      // A tenant-wide finance role must not lend its scope to the principal.
      { role: "finance", organization_id: null },
    ]),
    { tenantWide: false, organizationIds: ["org-b"] },
  );
  assertEquals(
    attendanceReportScope([
      { role: "principal", organization_id: "org-b" },
      { role: "principal", organization_id: "org-a" },
    ]),
    { tenantWide: false, organizationIds: ["org-a", "org-b"] },
  );
  assertEquals(
    financeReportScope([{ role: "owner", organization_id: null }]),
    { tenantWide: true, organizationIds: [] },
  );
});

Deno.test("REGRESSION: generic report queries apply school scope and paginate", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(
    source.includes('query.in("organization_id", scope.organizationIds)') &&
      source.match(
          /query\.in\(\s*"student\.organization_id",\s*scope\.organizationIds,?\s*\)/g,
        )?.length === 2 &&
      source.match(/organizationIds: scope\.tenantWide/g)?.length === 2,
    "every student-derived report must constrain organization-scoped roles",
  );
  assert(
    !source.includes(".limit(500)") &&
      source.match(/fetchStableReportRows\(/g)?.length === 5,
    "all five official report branches must use deterministic pagination",
  );
});

Deno.test("finance reports: the finance mandate, not a rank", () => {
  for (const role of ["admin", "finance", "bursar", "principal", "owner"]) {
    assert(hasFinanceReportAccess([{ role }]), `${role} may read finance`);
  }
  // Aliases resolve.
  assert(hasFinanceReportAccess([{ role: "accountant" }]));
  assert(hasFinanceReportAccess([{ role: "university_bursar" }]));

  // REGRESSION: academic and ops roles out-rank MAX_INVITER_LEVEL and used to
  // pull the school's collections.
  for (
    const role of [
      "professor",
      "exam_officer",
      "dean",
      "hod",
      "registrar",
      "vendor",
      "platform_admin",
      "games_master",
      "teacher",
      "student",
      "parent",
    ]
  ) {
    assertEquals(
      hasFinanceReportAccess([{ role }]),
      false,
      `${role} must not read finance reports`,
    );
  }
  assertEquals(hasFinanceReportAccess([]), false);
  assertEquals(hasFinanceReportAccess(null), false);
});

Deno.test("academic reports: the academic-records capability, scoped by school", () => {
  assert(
    hasAcademicReportAccess([{ role: "principal", organization_id: ORG }], ORG),
  );
  // A NULL organization_id role row is explicitly tenant-wide.
  assert(
    hasAcademicReportAccess([{ role: "admin", organization_id: null }], ORG),
  );

  // REGRESSION: money/ops roles are refused the roster and the grades.
  for (
    const role of [
      "bursar",
      "finance",
      "accountant",
      "university_bursar",
      "vendor",
      "platform_admin",
      "games_master",
      "discipline_master",
      "industrial_liaison",
      "attachment_coordinator",
    ]
  ) {
    assertEquals(
      hasAcademicReportAccess([{ role, organization_id: null }], ORG),
      false,
      `${role} must not read student records`,
    );
  }

  // REGRESSION: a principal provisioned for another school in the same tenant.
  assertEquals(
    hasAcademicReportAccess(
      [{ role: "principal", organization_id: "org-b" }],
      ORG,
    ),
    false,
  );

  assertEquals(hasAcademicReportAccess([], ORG), false);
  assertEquals(hasAcademicReportAccess(null, ORG), false);
});

Deno.test("the two capabilities do not overlap where they must not", () => {
  // A bursar reads money, never a child's grades. A dean reads grades, never
  // the school's revenue. Neither relationship is expressible as a rank.
  assert(hasFinanceReportAccess([{ role: "bursar" }]));
  assertEquals(
    hasAcademicReportAccess([{ role: "bursar", organization_id: null }], ORG),
    false,
  );

  assert(
    hasAcademicReportAccess([{ role: "dean", organization_id: null }], ORG),
  );
  assertEquals(hasFinanceReportAccess([{ role: "dean" }]), false);
});
