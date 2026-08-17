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
  hasAttendanceReportPrivilege,
  hasOrganizationScopedAttendanceAccess,
  resolveSectionOrganizationId,
} from "./authz.ts";

const ORG_A = "org-A-tagged";
const ORG_B = "org-B-tagged";
const TENANT = "tenant-tagged";

Deno.test("management-tier roles from user_roles are allowed", () => {
  for (const role of [
    "admin",
    "school_admin",
    "principal",
    "finance",
    "bursar",
    "exam_officer",
    "owner",
  ]) {
    assert(
      hasAttendanceReportPrivilege([{ role }], false),
      `${role} should be allowed`,
    );
  }
});

Deno.test("a caller holding multiple roles is allowed if ANY is privileged", () => {
  assert(
    hasAttendanceReportPrivilege([{ role: "parent" }, { role: "principal" }], false),
    "principal among roles should grant access",
  );
});

Deno.test("end users / weak support / unknown roles are DENIED", () => {
  for (const role of ["student", "parent", "nurse", "librarian", "teacher", "security", "not_a_role", ""]) {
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
  // Same for the other management-tier roles the tier gate admits.
  for (const role of ["admin", "school_admin", "bursar", "exam_officer"]) {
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
      { class_id: "class-tagged", classes: { organization_id: ORG_B, tenant_id: TENANT } },
      TENANT,
    ),
    ORG_B,
  );
  assertEquals(
    resolveSectionOrganizationId(
      { class_id: "class-tagged", classes: [{ organization_id: ORG_B, tenant_id: TENANT }] },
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
  assertEquals(resolveSectionOrganizationId({ class_id: null, classes: null }, TENANT), null);
  assertEquals(resolveSectionOrganizationId(null, TENANT), null);
  assertEquals(
    resolveSectionOrganizationId({ classes: { organization_id: "" } }, TENANT),
    null,
  );
});
