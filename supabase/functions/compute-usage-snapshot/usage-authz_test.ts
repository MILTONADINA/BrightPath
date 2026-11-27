// INV-TENANCY-002 + INV-TRUTH-002 regression for compute-usage-snapshot.
//
// THE BUG (F1152), two halves of one response:
//
//  1. AUTHORIZATION. The gate read `.select("role")` — the capability WITHOUT
//     its organization scope — and then string-matched it. `user_roles` rows are
//     school-scoped; only `organization_id IS NULL` is tenant-wide. But the
//     counts this endpoint takes are `.eq("tenant_id", tenantId)` across EVERY
//     school, and `tenant_usage_snapshots` has no organization column at all
//     (schema.prisma:6980 — tenant_id + snapshot_date). So a principal or bursar
//     provisioned for school A alone read school A+B+C totals and overwrote the
//     one row that drives subscription limits and billing for the whole tenant.
//
//  2. TRUTH. The same response reported `limits: { max_students: 1000,
//     max_staff: 100, max_storage_gb: 50 }` — three literals. The tenant's OWN
//     limits are `tenants.max_students` / `max_staff` (baseline migration.sql
//     6741-6742, DEFAULT 100 / 20), and there is no max_storage_gb column on
//     `tenants` at all. A default tenant was told it had ten times the student
//     allowance it is provisioned for, next to a real usage count.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/compute-usage-snapshot/usage-authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  hasTenantWideUsageAccess,
  USAGE_SNAPSHOT_BILLING_ROLES,
} from "./usage-authz.ts";
import { computeAndPersistUsageSnapshot } from "./usage-snapshot.ts";

const SCHOOL_A = "school-a-usage-snapshot";
const SCHOOL_B = "school-b-usage-snapshot";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

// ── 1. Authorization ─────────────────────────────────────────────────────────

Deno.test("REGRESSION: a school-scoped billing role cannot rewrite the tenant snapshot", () => {
  for (
    const role of ["principal", "school_admin", "bursar", "admin", "finance"]
  ) {
    assertEquals(
      hasTenantWideUsageAccess([{ role, organization_id: SCHOOL_A }]),
      false,
      `${role} bound to one school must not overwrite tenant-wide usage`,
    );
  }
});

Deno.test("REGRESSION: capability and tenant-wide scope must come from the SAME row", () => {
  // A school-A bursar plus a tenant-wide TEACHER: neither row alone authorizes
  // the write, and the pre-fix code could not even see the difference.
  assertEquals(
    hasTenantWideUsageAccess([
      { role: "bursar", organization_id: SCHOOL_A },
      { role: "teacher", organization_id: null },
    ]),
    false,
  );
  // Same rows, the other way round: a tenant-wide bursar DOES qualify.
  assertEquals(
    hasTenantWideUsageAccess([
      { role: "teacher", organization_id: SCHOOL_A },
      { role: "bursar", organization_id: null },
    ]),
    true,
  );
});

Deno.test("PRESERVATION: a tenant-wide billing role still passes, aliases included", () => {
  for (
    const role of [
      "owner",
      "school_owner", // alias -> owner
      "platform_admin",
      "super_admin", // alias -> platform_admin
      "admin",
      "school_admin", // alias -> admin
      "principal",
      "head_teacher", // alias -> principal
      "finance",
      "accountant", // alias -> finance
      "bursar",
      "university_bursar", // alias -> bursar
    ]
  ) {
    assertEquals(
      hasTenantWideUsageAccess([{ role, organization_id: null }]),
      true,
      `${role} must keep tenant-wide billing access`,
    );
    // …and an absent column is the same as NULL (PostgREST omits it if unset).
    assertEquals(hasTenantWideUsageAccess([{ role }]), true, role);
  }
});

Deno.test("fail-closed: no rows, null rows and non-billing roles are denied", () => {
  assertEquals(hasTenantWideUsageAccess(null), false);
  assertEquals(hasTenantWideUsageAccess(undefined), false);
  assertEquals(hasTenantWideUsageAccess([]), false);
  assertEquals(hasTenantWideUsageAccess([{ role: null }]), false);
  for (const role of ["teacher", "parent", "student", "vendor", "librarian"]) {
    assertEquals(
      hasTenantWideUsageAccess([{ role, organization_id: null }]),
      false,
      role,
    );
  }
});

Deno.test("the billing allowlist is a capability set, not a rank threshold", () => {
  // exam_officer / professor / dean all sit at hierarchy level <= 35 but have
  // no billing mandate — INV-AUTHZ-001.
  for (
    const role of ["exam_officer", "professor", "dean", "registrar", "vendor"]
  ) {
    assert(
      !USAGE_SNAPSHOT_BILLING_ROLES.has(role),
      `${role} must not hold the billing-snapshot capability`,
    );
  }
});

Deno.test("WIRING: the handler reads organization_id and uses the tenant-wide gate", () => {
  assert(
    /\.from\("user_roles"\)\s*\n\s*\.select\("role, organization_id"\)/.test(
      src,
    ),
    'the user_roles read must select "role, organization_id" — the caller\'s scope',
  );
  assert(
    src.includes("if (!hasTenantWideUsageAccess(callerRoles))"),
    "the gate must be the same-row tenant-wide check",
  );
  assert(
    !src.includes("USAGE_ADMIN_ROLES"),
    "the organization-blind string allowlist must be gone",
  );
  const gateAt = src.indexOf("if (!hasTenantWideUsageAccess(callerRoles))");
  const computeAt = src.indexOf("await computeAndPersistUsageSnapshot(");
  assert(gateAt >= 0 && computeAt > gateAt, "the gate must precede the upsert");
});

// ── 2. Truth: limits come from the tenant row ────────────────────────────────

Deno.test("REGRESSION: plan limits are the tenant's own, never invented", async () => {
  const snapshot = await computeAndPersistUsageSnapshot(
    "tenant-default",
    {
      countStudents: () => Promise.resolve({ count: 12, error: null }),
      countStaff: () => Promise.resolve({ count: 3, error: null }),
      countUsers: () => Promise.resolve({ count: 15, error: null }),
      persist: () => Promise.resolve({ id: "snap", error: null }),
    },
    new Date("2026-08-21T09:00:00.000Z"),
    "UTC",
    { max_students: 100, max_staff: 20 },
  );
  assertEquals(snapshot.limits, { max_students: 100, max_staff: 20 });
  assert(
    !("max_storage_gb" in snapshot.limits),
    "there is no max_storage_gb column on tenants; the response must not invent one",
  );
});

Deno.test("REGRESSION: a tenant with no recorded limit reports null, not a number", async () => {
  const snapshot = await computeAndPersistUsageSnapshot(
    "tenant-unlimited",
    {
      countStudents: () => Promise.resolve({ count: 4000, error: null }),
      countStaff: () => Promise.resolve({ count: 300, error: null }),
      countUsers: () => Promise.resolve({ count: 4300, error: null }),
      persist: () => Promise.resolve({ id: "snap", error: null }),
    },
    new Date("2026-08-21T09:00:00.000Z"),
    "UTC",
    { max_students: null, max_staff: null },
  );
  assertEquals(snapshot.limits, { max_students: null, max_staff: null });
});

Deno.test("WIRING: the handler sources the limits from the tenants row", () => {
  assert(
    src.includes('.select("timezone, max_students, max_staff")'),
    "the tenants read must fetch the tenant's own limits",
  );
  assert(
    /max_students: numericLimit\(tenant\.max_students\)/.test(src) &&
      /max_staff: numericLimit\(tenant\.max_staff\)/.test(src),
    "the limits passed into the computation must come from the tenants row",
  );
  assert(
    !/max_storage_gb/.test(src) && !/max_students:\s*1000/.test(src),
    "no fabricated limit literal may survive",
  );
});
