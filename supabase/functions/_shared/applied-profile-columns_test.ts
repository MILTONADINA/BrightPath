// INV-CONTRACT-008 — a shipped edge path MUST NOT reference a column the
// APPLIED schema does not have.
//
// `supabase/migrations/` is a queue; production is
// `backend/prisma/migrations/0_baseline/migration.sql` plus
// `backend/prisma/applied-ddl.sql`. The applied DDL DROPS `profiles.school_id`
// (`ALTER TABLE public.profiles DROP COLUMN IF EXISTS school_id`), and three
// shipped edge references to it survived review because every one of them
// *looks* right:
//
//   generate-pdf-report/index.ts  `.select("tenant_id, school_id")`
//       → PostgREST 42703 on the whole SELECT → profileError truthy →
//         400 "No tenant context" for EVERY report request, every tenant.
//   bulk-create-users/index.ts    `.select("tenant_id, school_id, …")`
//       → 503 "Unable to verify user profile" before any account is created.
//   bulk-create-users/index.ts    `.insert({ …, school_id: profile.school_id })`
//       → each per-user profile insert fails, the just-created auth user is
//         rolled back, and the import can never succeed.
//
// This test derives the dropped-column set FROM THE DDL rather than hardcoding
// it, so any future contraction is caught on the same day it is applied, and
// sweeps every shipped edge function rather than the three that were found.
//
// Run:
//   deno test --no-lock --no-check --allow-read \
//     supabase/functions/_shared/applied-profile-columns_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const repoRoot = new URL("../../../", import.meta.url);
const functionsDir = new URL("supabase/functions/", repoRoot);

const BASELINE_DDL = "backend/prisma/migrations/0_baseline/migration.sql";
const APPLIED_DDL = "backend/prisma/applied-ddl.sql";

async function readRepoFile(relative: string): Promise<string> {
  return await Deno.readTextFile(new URL(relative, repoRoot));
}

/** Columns of the baseline CREATE TABLE "public"."profiles" ( … ). */
function baselineProfileColumns(sql: string): Set<string> {
  const start = sql.indexOf('CREATE TABLE "public"."profiles" (');
  assert(start >= 0, "baseline must declare public.profiles");
  const end = sql.indexOf("\n);", start);
  assert(end > start, "baseline profiles declaration must terminate");
  const columns = new Set<string>();
  for (const line of sql.slice(start, end).split("\n").slice(1)) {
    const match = line.match(/^\s{4}"([a-z0-9_]+)"\s/i);
    if (match) columns.add(match[1].toLowerCase());
  }
  return columns;
}

/** ALTER TABLE (public.)?profiles ADD/DROP/RENAME COLUMN, in applied order. */
function applyProfileAlters(sql: string, columns: Set<string>): Set<string> {
  const result = new Set(columns);
  // Strip `--` comments first: the applied DDL heads every statement with a
  // comment banner, which would otherwise defeat the statement anchor.
  const statements = sql.replace(/--[^\n]*/g, "").split(";");
  for (const statement of statements) {
    if (
      !/^\s*ALTER\s+TABLE\s+(?:"?public"?\s*\.\s*)?"?profiles"?\s/i.test(
        statement,
      )
    ) continue;
    const added = statement.match(
      /ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?"?([a-z0-9_]+)"?/i,
    );
    if (added) result.add(added[1].toLowerCase());
    const dropped = statement.match(
      /DROP\s+COLUMN\s+(?:IF\s+EXISTS\s+)?"?([a-z0-9_]+)"?/i,
    );
    if (dropped) result.delete(dropped[1].toLowerCase());
    const renamed = statement.match(
      /RENAME\s+COLUMN\s+"?([a-z0-9_]+)"?\s+TO\s+"?([a-z0-9_]+)"?/i,
    );
    if (renamed) {
      result.delete(renamed[1].toLowerCase());
      result.add(renamed[2].toLowerCase());
    }
  }
  return result;
}

async function appliedProfileColumns(): Promise<{
  applied: Set<string>;
  dropped: Set<string>;
}> {
  const baseline = baselineProfileColumns(await readRepoFile(BASELINE_DDL));
  const applied = applyProfileAlters(
    await readRepoFile(APPLIED_DDL),
    baseline,
  );
  const dropped = new Set(
    [...baseline].filter((column) => !applied.has(column)),
  );
  return { applied, dropped };
}

/** Strip comments so a WARNING ABOUT a dropped column is not read as a use. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

async function shippedEdgeSources(): Promise<Map<string, string>> {
  const sources = new Map<string, string>();
  for await (const entry of Deno.readDir(functionsDir)) {
    if (!entry.isDirectory || entry.name.startsWith("_")) continue;
    const dir = new URL(`${entry.name}/`, functionsDir);
    for await (const file of Deno.readDir(dir)) {
      if (!file.isFile || !file.name.endsWith(".ts")) continue;
      if (file.name.endsWith("_test.ts")) continue;
      sources.set(
        `${entry.name}/${file.name}`,
        stripComments(await Deno.readTextFile(new URL(file.name, dir))),
      );
    }
  }
  return sources;
}

Deno.test("the applied profiles schema is parsed, not assumed", async () => {
  const { applied, dropped } = await appliedProfileColumns();
  // A parse that finds nothing must not read as a pass (INV-VERIFY-002).
  assert(applied.size >= 15, `parsed only ${applied.size} profiles columns`);
  for (const column of ["id", "tenant_id", "organization_id", "status"]) {
    assert(applied.has(column), `applied profiles must keep ${column}`);
  }
  assertEquals(applied.has("school_id"), false);
  assert(dropped.has("school_id"), "school_id must be seen as dropped");
});

Deno.test("no edge function reads a dropped profiles column", async () => {
  const { dropped } = await appliedProfileColumns();
  const offenders: string[] = [];
  for (const [name, source] of await shippedEdgeSources()) {
    for (const column of dropped) {
      // (a) inside a profiles query block: select lists, insert/update objects.
      for (
        const match of source.matchAll(/\.from\(\s*['"]profiles['"]\s*\)/g)
      ) {
        const block = source.slice(match.index!, match.index! + 900);
        if (new RegExp(`\\b${column}\\b`).test(block)) {
          offenders.push(`${name}: profiles query references ${column}`);
        }
      }
      // (b) property reads off a resolved profile row anywhere in the file.
      if (new RegExp(`\\bprofiles?\\s*\\??\\.\\s*${column}\\b`).test(source)) {
        offenders.push(`${name}: reads profile.${column}`);
      }
    }
  }
  assertEquals(
    offenders,
    [],
    `edge code depends on profiles columns the applied schema dropped:\n${
      offenders.join("\n")
    }`,
  );
});
