// INV-CONTRACT-008 — test-whatsapp-connection MUST NOT filter `profiles` on a
// column that exists in no applied schema.
//
// THE BUG: the tenant-admin branch read
//
//     .from("profiles").select("tenant_id").eq("id", auth.userId)
//       .is("deleted_at", null).maybeSingle()
//
// `profiles` has NO `deleted_at` column — not in the applied baseline
// (backend/prisma/migrations/0_baseline/migration.sql:4914-4933), not in
// backend/prisma/applied-ddl.sql (which adds `deleted_at` to payments,
// invoices, credit_notes, fee_structures, student_enrollments and grades — not
// profiles), and not in any pending supabase/migrations file. Its soft-delete
// column is `archived_at`, and its lifecycle column is `status`.
//
// PostgREST answers an unknown filter column with 42703, so `profileError` was
// ALWAYS truthy and the branch returned 403 — no school admin could ever test
// their own WhatsApp integration; only platform admins, who skip this block,
// could use the function at all.
//
// This test asserts against the APPLIED DDL rather than a hand-written list, so
// it also catches the same mistake being made with any other phantom column.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/test-whatsapp-connection/profile-schema_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

// The profile read is made once, by verifyUser in the shared gate (INV-SEC-040):
// the handler no longer re-reads it with a filter of its own.
const handlerSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);
const source = await Deno.readTextFile(
  new URL("../_shared/test-connection-auth.ts", import.meta.url),
);
const code = source
  .split("\n")
  .filter((line) => !line.trim().startsWith("//"))
  .join("\n");

/** Columns of `public.profiles` as the LIVE database actually has them. */
async function appliedProfileColumns(): Promise<Set<string>> {
  const baseline = await Deno.readTextFile(
    new URL(
      "../../../backend/prisma/migrations/0_baseline/migration.sql",
      import.meta.url,
    ),
  );
  const start = baseline.indexOf('CREATE TABLE "public"."profiles" (');
  assert(start > 0, "profiles must exist in the applied baseline");
  const body = baseline.slice(start, baseline.indexOf(");", start));
  const columns = new Set<string>();
  for (const match of body.matchAll(/^\s{4}"([a-z_]+)"\s/gm)) {
    columns.add(match[1]);
  }
  // applied-ddl.sql carries the columns Prisma shipped outside that history.
  const appliedDdl = await Deno.readTextFile(
    new URL("../../../backend/prisma/applied-ddl.sql", import.meta.url),
  );
  for (
    const match of appliedDdl.matchAll(
      /ALTER TABLE (?:public\.)?profiles\s+ADD COLUMN IF NOT EXISTS ([a-z_]+)/gi,
    )
  ) {
    columns.add(match[1]);
  }
  return columns;
}

/** The `.from("profiles")` query block in the shared verifyUser gate. */
function profilesQuery(): string {
  const index = code.indexOf('.from("profiles")');
  assert(index > 0, "the shared gate must read profiles");
  return code.slice(index, index + 400);
}

Deno.test("INV-SEC-040: the WhatsApp handler does not re-read profiles with a filter of its own", () => {
  assert(!handlerSource.includes('.from("profiles")'));
});

Deno.test("INV-CONTRACT-008: every profiles filter names an APPLIED column", async () => {
  const applied = await appliedProfileColumns();
  assert(applied.has("archived_at"), "sanity: profiles has archived_at");
  assertEquals(
    applied.has("deleted_at"),
    false,
    "sanity: profiles has NO deleted_at in the applied schema",
  );

  const query = profilesQuery();
  const referenced = [
    ...query.matchAll(/\.(?:eq|is|neq|in)\(\s*["']([a-z_]+)["']/g),
  ].map((m) => m[1]);
  assert(referenced.length > 0, "the profiles read must filter on something");
  for (const column of referenced) {
    assert(
      applied.has(column),
      `profiles.${column} does not exist in the applied schema — PostgREST answers 42703 and this branch 403s every legitimate caller`,
    );
  }

  const selected = /\.select\(\s*["']([^"']+)["']/.exec(query)?.[1] ?? "";
  for (const column of selected.split(",").map((c) => c.trim())) {
    if (!column) continue;
    assert(
      applied.has(column),
      `profiles.${column} is selected but does not exist in the applied schema`,
    );
  }
});

Deno.test("INV-SEC-040: the soft-delete column is the real one (archived_at), and status still gates", () => {
  const query = profilesQuery();
  assert(
    /\.select\(\s*["'][^"']*\barchived_at\b/.test(query),
    "archived_at must be selected so an archived profile can be refused",
  );
  assert(
    /if\s*\(\s*profile\.archived_at\s*!==\s*null\s*&&\s*profile\.archived_at\s*!==\s*undefined\s*\)\s*\{\s*return\s*\{\s*\.\.\.REFUSALS\.accountInactive\s*\}/
      .test(code),
    "INV-SEC-040: an archived profile (archived_at set) must be refused with the accountInactive refusal",
  );
  assert(
    /\.select\(\s*["'][^"']*\bstatus\b/.test(query),
    "the lifecycle column must be read so a disabled account cannot pass",
  );
  assert(
    /isDisabledProfileStatus\(/.test(code),
    "a suspended/archived/disabled profile must not reach the tenant probe",
  );
});
