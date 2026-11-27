// Regression test (dead-ui / wrong-column read): get-network-usage counted
// "active users" with `.eq("is_active", true)`, but the `profiles` table
// (migration 20260117000000_baseline.sql) has NO `is_active` column — it uses
// `status VARCHAR(50) DEFAULT 'active'` plus a soft-delete `archived_at`.
// PostgREST rejects a filter on an unknown column (42703), so supabase-js
// returned { count: null }; the code reported `active_users: userCount || 0`,
// pinning the platform-admin usage dashboard to 0 active users forever while
// tenants/students counts were correct.
//
// Fix: filter on the real column (`status = 'active'`, exclude `archived_at`)
// AND surface the query error as a 500 instead of silently reporting 0. This
// walks the real source file and FAILS against the pre-fix code.
//
// Run: deno test --allow-read \
//   supabase/functions/get-network-usage/active-users-column_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

async function readSource(): Promise<string> {
  return await Deno.readTextFile(new URL("./index.ts", import.meta.url));
}

// Isolate the profiles (active_users) query block from the source.
function profilesBlock(src: string): string {
  const start = src.indexOf('.from("profiles")');
  assert(start !== -1, "expected a profiles query in get-network-usage");
  return src.slice(start, start + 400);
}

Deno.test("active_users: filters profiles on the real status column, not is_active", async () => {
  const src = await readSource();
  const block = profilesBlock(src);

  // Must NOT filter on the non-existent is_active column.
  assert(
    !/\.(eq|is)\(\s*["']is_active["']/.test(src),
    "get-network-usage must not filter profiles on the non-existent is_active column",
  );

  // Must filter on status = 'active' (the actual schema column).
  assert(
    /\.eq\(\s*["']status["']\s*,\s*["']active["']\s*\)/.test(block),
    'profiles query must filter on .eq("status", "active")',
  );

  // Must exclude soft-deleted (archived) rows.
  assert(
    /\.is\(\s*["']archived_at["']\s*,\s*null\s*\)/.test(block),
    'profiles query must exclude archived rows via .is("archived_at", null)',
  );
});

Deno.test("active_users: surfaces a query error as 500 instead of reporting 0", async () => {
  const src = await readSource();

  // The profiles count must be destructured WITH its error and that error must
  // be checked (fail loud) rather than swallowed into `count || 0`.
  assert(
    /const\s*\{\s*count:\s*userCount\s*,\s*error:\s*\w+\s*\}\s*=\s*await/.test(
      src,
    ),
    "active_users query must destructure { count, error } from the profiles count",
  );
  assert(
    src.includes("if (userErr2 || userCount === null)"),
    "active_users query error must be checked and surfaced (not swallowed)",
  );
  assert(
    /status:\s*500/.test(src.slice(src.indexOf("userErr2"))),
    "a profiles count error must return HTTP 500",
  );
});

Deno.test("REGRESSION: no resolved count error becomes a truthful-looking zero", async () => {
  const src = await readSource();
  for (
    const check of [
      "platformAdminError || isPlatformAdmin === null",
      "tenantCountError || tenantCount === null",
      "userErr2 || userCount === null",
      "studentCountError || studentCount === null",
    ]
  ) {
    assert(src.includes(check), `missing checked count result: ${check}`);
  }
  assert(!src.includes("tenantCount || 0"));
  assert(!src.includes("userCount || 0"));
  assert(!src.includes("studentCount || 0"));
});

Deno.test("platform role lookup includes the canonical super_admin alias", async () => {
  const src = await readSource();
  assert(src.includes("PLATFORM_ADMIN_ROLE_VALUES"));
  assert(/\.in\(\s*["']role["']/.test(src));
});
