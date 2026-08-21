import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  assignmentOrganizationId,
  hasOrganizationScopedArchiveAccess,
} from "./archive-authz.ts";

const TENANT = "tenant-1";
const SCHOOL_A = "school-a";
const SCHOOL_B = "school-b";

Deno.test("REGRESSION: a school-A privileged role cannot download school-B submissions", () => {
  const organizationId = assignmentOrganizationId(
    {
      class_id: "class-b",
      classes: { tenant_id: TENANT, organization_id: SCHOOL_B },
    },
    TENANT,
  );

  assertEquals(organizationId, SCHOOL_B);
  assertFalse(
    hasOrganizationScopedArchiveAccess(
      [{ role: "principal", organization_id: SCHOOL_A }],
      organizationId,
    ),
  );
});

Deno.test("a same-organization or explicitly tenant-wide privileged role is allowed", () => {
  assert(
    hasOrganizationScopedArchiveAccess(
      [{ role: "hod", organization_id: SCHOOL_B }],
      SCHOOL_B,
    ),
  );
  assert(
    hasOrganizationScopedArchiveAccess(
      [{ role: "admin", organization_id: null }],
      SCHOOL_B,
    ),
  );
});

Deno.test("capability and organization scope must come from the same role row", () => {
  assertFalse(
    hasOrganizationScopedArchiveAccess(
      [
        { role: "principal", organization_id: SCHOOL_A },
        { role: "teacher", organization_id: SCHOOL_B },
      ],
      SCHOOL_B,
    ),
  );
});

Deno.test("an unprovable assignment organization denies organization-bound roles", () => {
  for (
    const assignment of [
      { class_id: null, classes: null },
      {
        class_id: "foreign-class",
        classes: { tenant_id: "other-tenant", organization_id: SCHOOL_A },
      },
      { class_id: "missing-embed", classes: null },
    ]
  ) {
    assertEquals(assignmentOrganizationId(assignment, TENANT), null);
    assertFalse(
      hasOrganizationScopedArchiveAccess(
        [{ role: "school_admin", organization_id: SCHOOL_A }],
        null,
      ),
    );
  }
  assertFalse(
    hasOrganizationScopedArchiveAccess(
      [{ role: "admin" }],
      SCHOOL_A,
    ),
    "a missing selected scope must not be interpreted as tenant-wide",
  );
});

Deno.test("REGRESSION: handler selects both scopes and fails closed on SELECT errors", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(source.includes("classes(organization_id, tenant_id)"));
  assert(source.includes('.select("role, organization_id")'));
  assert(source.includes("if (assignmentError)"));
  assert(source.includes("if (rolesError)"));
  assert(source.includes("assignmentOrganizationId("));
  assert(source.includes("hasOrganizationScopedArchiveAccess("));
});
