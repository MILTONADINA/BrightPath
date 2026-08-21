// Regression test (rbac-gaps / dead-ui): generate-report-card resolved the
// caller role with `.from("profiles").select("role")`, but the `profiles` table
// (migration 20260117000000_baseline.sql) has NO `role` column. PostgREST
// rejects a select on an unknown column (42703), so `callerProfile` was null and
// `callerRole` was null. `isReportPrivileged(null)` is false, so EVERY caller —
// admin/principal/teacher included — fell into the ownership branch and was
// denied 403 unless they were the student themselves or a linked parent. The
// staff report-card generator (ReportCardGenerator.tsx) was fully broken.
//
// Fix: read the canonical `user_roles` table scoped to user_id + tenant_id and
// gate with `anyRolePrivileged(callerRoles)` (fail-closed: a query error / no
// privileged role falls through to the own/linked-parent ownership gate). This
// walks the real source file and FAILS against the pre-fix code.
//
// Run: deno test --allow-read \
//   supabase/functions/generate-report-card/role-gate_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

async function readSource(): Promise<string> {
  return await Deno.readTextFile(new URL("./index.ts", import.meta.url));
}

Deno.test("role gate: does NOT read the non-existent profiles.role column", async () => {
  const src = await readSource();
  // The caller-role resolution must not select `role` from `profiles`.
  assert(
    !/\.from\(\s*["']profiles["']\s*\)[\s\S]{0,80}\.select\(\s*["']role["']/.test(
      src,
    ),
    "generate-report-card must not resolve the caller role from profiles.role (no such column)",
  );
});

Deno.test("role gate: resolves roles from the canonical user_roles table", async () => {
  const src = await readSource();
  const start = src.indexOf('.from("user_roles")');
  assert(start !== -1, "expected a user_roles query for the caller role");
  const block = src.slice(start, start + 300);

  // NOTE (test previously encoded the defect): this used to assert the select
  // was EXACTLY `.select("role")`, which pinned the organization-blind read in
  // place — the caller's `user_roles.organization_id` (their school scope) was
  // never fetched, so the gate could not tell a school-A principal from a
  // tenant-wide one. The role AND its organization scope must both be read.
  assert(
    /\.select\(\s*["']role,\s*organization_id["']\s*\)/.test(block),
    'user_roles query must select "role, organization_id" (the caller\'s school scope)',
  );
  // Scoped to the caller and their tenant (no cross-tenant role leakage).
  assert(
    /\.eq\(\s*["']user_id["']\s*,\s*callerUserId\s*\)/.test(block),
    'user_roles query must scope to .eq("user_id", callerUserId)',
  );
  assert(
    /\.eq\(\s*["']tenant_id["']\s*,\s*tenantId\s*\)/.test(block),
    'user_roles query must scope to .eq("tenant_id", tenantId)',
  );
});

Deno.test("role gate: privilege check uses the report-card capability over the roles array", async () => {
  const src = await readSource();
  // The gate takes the student's organization as its second argument: the
  // one-argument form (asserted here before) was organization-blind.
  //
  // NOTE (F1152, INV-CONTRACT-006): this used to pin `hasReportCardStaffAccess`,
  // the BROAD academic-records set shared with generate-pdf-report and
  // get-class-performance. That set admits owner / org_admin / registrar /
  // dean / hod / exam_officer, none of which the canonical route
  // GET /report-cards/student/:studentId accepts, and omits `teacher`, which it
  // does. The report-card route must use the route-specific mirror.
  assert(
    /if\s*\(\s*!hasReportCardRouteStaffAccess\(\s*callerRoles\s*,\s*studentOrganizationId\s*\)\s*\)/
      .test(src),
    "the authZ gate must branch on !hasReportCardRouteStaffAccess(callerRoles, studentOrganizationId)",
  );
  // The dead single-role helper must no longer drive the gate.
  assert(
    !/isReportPrivileged\(\s*callerRole\s*\)/.test(src),
    "must not gate on the dead isReportPrivileged(callerRole) single-role path",
  );
  // REGRESSION (F1176): invitation RANK must no longer decide academic-record
  // access — that admitted bursar/finance/university_bursar/vendor.
  assert(
    !/anyRolePrivileged/.test(src),
    "the invitation-rank predicate must not gate report-card access",
  );
});

Deno.test("REGRESSION: the student lookup reads organization_id so the gate can scope by school", async () => {
  const src = await readSource();
  const start = src.indexOf('.from("students")');
  assert(start !== -1, "expected a students query");
  const block = src.slice(start, start + 400);
  assert(
    /\borganization_id\b/.test(block),
    "the students select must include organization_id (the student's school)",
  );
  assert(
    /const\s+studentOrganizationId\s*=\s*organizationScope\(\s*student\.organization_id\s*\)/
      .test(src),
    "the student's organization must be normalised through organizationScope (null = not proven)",
  );
});

Deno.test("REGRESSION: the school header is fetched by the student's organization, not tenant-wide .single()", async () => {
  const src = await readSource();
  const start = src.indexOf('.from("organizations")');
  assert(start !== -1, "expected an organizations query");
  const block = src.slice(start, start + 400);
  assert(
    /\.eq\(\s*["']id["']\s*,\s*studentOrganizationId\s*\)/.test(block),
    "organizations must be looked up by the student's organization id",
  );
  assert(
    /\.eq\(\s*["']tenant_id["']\s*,\s*tenantId\s*\)/.test(block),
    "the organizations lookup must still re-check tenant_id",
  );
  // `.single()` on a tenant with several schools resolves with a PGRST116 error
  // and rendered the placeholder heading "School" on an official document.
  assert(
    !/\.single\(\s*\)/.test(block),
    "must not use .single() for the school header (multi-school tenants error)",
  );
});
