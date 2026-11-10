#!/usr/bin/env node
/**
 * INV-AUTHZ-003 — A GRANT outranks an RLS policy.
 *
 * `tenant_id = get_user_tenant_id()` is not a role gate: once a signed-in role
 * holds a write privilege on a table, every row policy beneath it is the only
 * check left, and any signed-in user can write any row of their tenant over
 * PostgREST, bypassing backend RBAC. This gate refuses a write privilege
 * (INSERT, UPDATE, DELETE, ALL, TRUNCATE) granted to `anon`, `authenticated`
 * or PUBLIC, in every migration that sorts after NEW_MIGRATION_CUTOFF.
 *
 * Scope: migrations are never edited once applied, so the cutoff is the newest
 * migration that existed when this gate was introduced. Grants in older
 * migrations are NOT checked here; they remain unreviewed debt. Reviewed
 * exceptions for new migrations go in ALLOWED_EXCEPTIONS with a reason.
 *
 * Usage: node scripts/check-migration-write-grants.mjs [--selftest]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = join(ROOT, 'supabase/migrations');

/** Newest migration present when this gate was introduced. Later files are checked. */
export const NEW_MIGRATION_CUTOFF = '20261108220000_staff_date_of_birth_nullable.sql';

const SIGNED_OUT_GRANTEES = new Set(['anon', 'authenticated', 'public']);
const WRITE_PRIVILEGES = new Set(['insert', 'update', 'delete', 'all', 'truncate']);
// Object kinds whose privileges are not row writes (EXECUTE, USAGE, CREATE).
const NON_TABLE_OBJECT = /^(function|procedure|routine|schema|type|domain|language|database|foreign\s)/i;

/**
 * Reviewed exceptions for NEW migrations. Empty by design: none is needed yet.
 * An entry is { file, grant } where `grant` is the normalized statement text
 * reported by the gate, plus a `reason` naming the reviewer's justification.
 */
const ALLOWED_EXCEPTIONS = [];

function stripSqlComments(sql) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');
}

/** Write-privilege GRANT statements in one migration that name a signed-out grantee. */
export function writeGrantViolations(sql, fileName) {
  const violations = [];
  const text = stripSqlComments(sql);
  const pattern = /\bgrant\s+([^;]*?)\s+on\s+([^;]*?)\s+to\s+([^;]*?)\s*(?:;|$)/gi;
  for (const match of text.matchAll(pattern)) {
    const [statement, privilegeList, objectClause, granteeList] = match;
    const privileges = privilegeList
      .replace(/\([^)]*\)/g, '')
      .split(',')
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    const writes = privileges.filter((p) => WRITE_PRIVILEGES.has(p));
    if (writes.length === 0) continue;
    if (NON_TABLE_OBJECT.test(objectClause.trim())) continue;
    const grantees = granteeList
      .split(',')
      .map((g) => g.trim().replace(/^"|"$/g, '').toLowerCase())
      .filter(Boolean);
    const signedOut = grantees.filter((g) => SIGNED_OUT_GRANTEES.has(g));
    if (signedOut.length === 0) continue;
    const normalized = statement.replace(/\s+/g, ' ').trim();
    const excepted = ALLOWED_EXCEPTIONS.some(
      (e) => e.file === fileName && e.grant === normalized,
    );
    if (excepted) continue;
    violations.push(
      `${fileName}: GRANT ${writes.join(', ').toUpperCase()} ON ${objectClause.trim()} TO ${signedOut.join(', ')} — INV-AUTHZ-003: a write privilege on a signed-in role bypasses backend RBAC and leaves only the row policy. Write through NestJS (service_role) or add a reviewed entry to ALLOWED_EXCEPTIONS.`,
    );
  }
  return violations;
}

/** Violations across migrations newer than the cutoff. `files` is [{ name, text }]. */
export function newMigrationViolations(files) {
  return files
    .filter((f) => f.name > NEW_MIGRATION_CUTOFF)
    .flatMap((f) => writeGrantViolations(f.text, f.name));
}

const SELFTEST = [
  ['GRANT INSERT ON public.t TO authenticated;', 1],
  ['grant update, delete on public.t to "authenticated";', 1],
  ['GRANT ALL ON TABLE public.t TO authenticated, anon;', 1],
  ['GRANT UPDATE (col_a) ON public.t TO authenticated;', 1],
  ['ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT INSERT ON TABLES TO authenticated;', 1],
  ['GRANT SELECT ON public.t TO authenticated;', 0],
  ['GRANT SELECT, INSERT ON public.t TO service_role;', 0],
  ['GRANT EXECUTE ON FUNCTION public.f() TO authenticated;', 0],
  ['GRANT USAGE ON SCHEMA public TO authenticated;', 0],
  ['REVOKE INSERT ON public.t FROM authenticated;', 0],
  ['-- GRANT INSERT ON public.t TO authenticated;', 0],
];

function selftest() {
  const failures = [];
  for (const [sql, expected] of SELFTEST) {
    const got = writeGrantViolations(sql, 'selftest.sql').length;
    if (got !== expected) failures.push(`expected ${expected} violation(s), got ${got}: ${sql}`);
  }
  const cutoffProbe = newMigrationViolations([
    { name: NEW_MIGRATION_CUTOFF, text: 'GRANT INSERT ON public.t TO authenticated;' },
    { name: '20261109000000_probe.sql', text: 'GRANT INSERT ON public.t TO authenticated;' },
  ]);
  if (cutoffProbe.length !== 1) {
    failures.push(`cutoff must exclude the cutoff file and include newer ones; got ${cutoffProbe.length}`);
  }
  if (failures.length) {
    console.error('FAIL: check-migration-write-grants selftest');
    for (const f of failures) console.error(`  ${f}`);
    process.exit(1);
  }
  console.log(`PASS: ${SELFTEST.length + 1} selftest cases`);
}

function main() {
  if (process.argv.includes('--selftest')) return selftest();
  const names = readdirSync(MIGRATIONS_DIR).filter((n) => n.endsWith('.sql'));
  const newer = names.filter((n) => n > NEW_MIGRATION_CUTOFF).sort();
  const files = newer.map((name) => ({
    name,
    text: readFileSync(join(MIGRATIONS_DIR, name), 'utf8'),
  }));
  const violations = newMigrationViolations(files);
  if (violations.length) {
    console.error('FAIL:');
    for (const v of violations) console.error(`  ${v}`);
    process.exit(1);
  }
  console.log(
    `PASS: ${newer.length} migration(s) newer than ${NEW_MIGRATION_CUTOFF} grant no write privilege to a signed-out role`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
