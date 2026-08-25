// INV-TENANCY-002 regression: capability and organization scope MUST come from
// the SAME `user_roles` row.
//
// THE BUG (F1152): bulk-import-execute ran TWO independent checks.
//   1. `canAnyRoleInvite(callerRoleRows, targetRole, false)` — pure capability,
//      organization-blind. Any held row that may grant `targetRole` wins.
//   2. `resolveImportOrganization(...)` -> `decideImportOrganization` — pure
//      SCOPE, capability-blind. Any organization named by ANY held row wins.
// Different rows could satisfy them. A caller holding
//   { role: "admin",   organization_id: SCHOOL_A }
//   { role: "teacher", organization_id: SCHOOL_B }
// borrowed the admin row's capability and the teacher row's membership, and a
// staff import naming SCHOOL_B with role=admin minted a school-B administrator
// — even though `teacher` is not in ACCOUNT_PROVISIONING_ROLES at all and the
// admin row has no authority outside school A.
//
// THE FIX: both the baseline gate and the per-row staff gate now go through
// `_shared/scoped-provisioning-authz.ts :: canProvisionRoleInOrganization`,
// which walks the rows and only permits a row that carries BOTH. This is the
// same helper the sibling bulk-create-users already used and the same one the
// parent path here already used — the staff/student path was the last holdout.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/bulk-import-execute/scoped-provisioning_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { canProvisionRoleInOrganization } from "../_shared/scoped-provisioning-authz.ts";
import { decideImportOrganization } from "./organization-scope.ts";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const SCHOOL_B = "22222222-2222-4222-8222-222222222222";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

const staffFnStart = src.indexOf("async function importStaff(");
const staffFnEnd = src.indexOf("async function importParent(");
assert(
  staffFnStart >= 0 && staffFnEnd > staffFnStart,
  "importStaff function must exist",
);
const importStaffSrc = src.slice(staffFnStart, staffFnEnd);
/** importStaff with `//` comment lines stripped — comments cite the old call. */
const importStaffCode = importStaffSrc
  .split("\n")
  .filter((line) => !line.trim().startsWith("//"))
  .join("\n");

// ── The exact attack the finding describes, at the decision level ────────────

Deno.test("INV-TENANCY-002: organization resolution also preserves same-row capability", () => {
  // The organization resolver used to be capability-blind and accepted school
  // B merely because a teacher row named it. It now derives scope only from
  // account-provisioning rows, so the exploit is closed before row processing.
  const resolution = decideImportOrganization({
    requestedOrganizationId: SCHOOL_B,
    requestedOrganization: { id: SCHOOL_B, is_active: true },
    tenantOrganizations: [],
    callerRoles: [
      { role: "admin", organization_id: SCHOOL_A },
      { role: "teacher", organization_id: SCHOOL_B },
    ],
  });
  assertEquals(resolution, {
    ok: false,
    status: 403,
    error: "Not permitted to import into this organization",
  });
});

Deno.test("INV-TENANCY-002: a borrowed membership cannot mint an admin in school B", () => {
  const gate = canProvisionRoleInOrganization(
    [
      { role: "admin", organization_id: SCHOOL_A },
      { role: "teacher", organization_id: SCHOOL_B },
    ],
    "admin",
    SCHOOL_B,
  );
  assertEquals(gate.ok, false);
});

Deno.test("INV-TENANCY-002: the borrowed membership cannot import ANY role into school B", () => {
  // `teacher` holds no provisioning capability, so even the weakest creatable
  // role must be refused in school B — this is what the baseline probe asserts.
  for (const targetRole of ["student", "teacher", "librarian", "admin"]) {
    assertEquals(
      canProvisionRoleInOrganization(
        [
          { role: "admin", organization_id: SCHOOL_A },
          { role: "teacher", organization_id: SCHOOL_B },
        ],
        targetRole,
        SCHOOL_B,
      ).ok,
      false,
      `${targetRole} must not be provisionable into a borrowed organization`,
    );
  }
});

Deno.test("PRESERVATION: the same caller still imports into their OWN school", () => {
  assertEquals(
    canProvisionRoleInOrganization(
      [
        { role: "admin", organization_id: SCHOOL_A },
        { role: "teacher", organization_id: SCHOOL_B },
      ],
      "teacher",
      SCHOOL_A,
    ).ok,
    true,
  );
  // …and a tenant-wide row (organization_id IS NULL) still reaches every school.
  assertEquals(
    canProvisionRoleInOrganization(
      [{ role: "owner", organization_id: null }],
      "admin",
      SCHOOL_B,
    ).ok,
    true,
  );
});

// ── Wiring: the runtime must actually route through the same-row helper ──────

Deno.test("WIRING: the per-row staff gate is organization-scoped", () => {
  assert(
    /const roleGate = canProvisionRoleInOrganization\(\s*callerRoleRows,\s*targetRole,\s*organizationId,\s*\)/
      .test(importStaffSrc),
    "importStaff must gate on canProvisionRoleInOrganization(callerRoleRows, " +
      "targetRole, organizationId) — a capability-only check lets an admin row " +
      "for school A mint an admin inside school B",
  );
  assert(
    !/canAnyRoleInvite\(/.test(importStaffCode),
    "importStaff must not fall back to the organization-blind capability check",
  );
});

Deno.test("WIRING: the resolved organization is re-proved against the caller's capability", () => {
  const resolvedAt = src.indexOf(
    "organizationId = resolution.ok ? resolution.organizationId : null;",
  );
  const scopedAt = src.indexOf(
    "const scopedBaseline = canProvisionRoleInOrganization(",
  );
  const loopAt = src.indexOf("for (let i = 0; i < data.length; i++)");
  assert(resolvedAt >= 0, "the organization resolution must exist");
  assert(
    scopedAt > resolvedAt,
    "a scoped baseline gate must follow the organization resolution — the " +
      "resolver's own scope check is capability-blind",
  );
  assert(
    scopedAt < loopAt,
    "the scoped gate must run BEFORE the first row is written",
  );
  assert(
    /const scopedBaseline = canProvisionRoleInOrganization\(\s*callerRoleRows,\s*["']student["'],\s*organizationId,\s*\)/
      .test(src),
    "the baseline probe must be the weakest creatable role bound to the " +
      "RESOLVED organization",
  );
  const guard = src.slice(scopedAt, loopAt);
  assert(
    /if \(!scopedBaseline\.ok\)/.test(guard) && /status: 403/.test(guard),
    "a caller with no provisioning authority in the target school must be " +
      "refused 403 before any write",
  );
});

Deno.test("WIRING: deterministic scope refusal precedes idempotency reservation", () => {
  const scopedAt = src.indexOf(
    "const scopedBaseline = canProvisionRoleInOrganization(",
  );
  const loopAt = src.indexOf("for (let i = 0; i < data.length; i++)");
  const reservation = src.indexOf("await reserveIdempotency(");
  assert(
    scopedAt >= 0 && scopedAt < reservation && reservation < loopAt,
    "the scoped 403 must happen before any durable key is reserved",
  );
});
