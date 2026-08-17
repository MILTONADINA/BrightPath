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

  assert(
    /\.select\(\s*["']role["']\s*\)/.test(block),
    'user_roles query must select the role column',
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
  assert(
    /if\s*\(\s*!hasReportCardStaffAccess\(\s*callerRoles\s*\)\s*\)/.test(src),
    "the authZ gate must branch on !hasReportCardStaffAccess(callerRoles)",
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
