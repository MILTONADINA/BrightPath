#!/usr/bin/env node
/**
 * INV-TENANCY-010: every table a migration creates in schema `public` ends the
 * migration chain with Row-Level Security enabled and at least one policy, and
 * is either tenant-scoped (has a `tenant_id` column) or a member of the closed,
 * reasoned control-plane catalogue.
 *
 * The chain is replayed statement by statement in filename order, so a table
 * created in one migration may be covered by a later one, and a dropped or
 * renamed table follows the replay. Only statically visible DDL counts: a
 * `DO` block is scanned for literal statements, but a dynamically built
 * `EXECUTE format(...)` is not evidence.
 *
 * Existing violations live in scripts/migration-rls-baseline.json. The gate
 * has no write mode: entries can only be deleted by hand once fixed, a stale
 * entry fails the gate, and BASELINE_CEILING pins the count from above.
 *
 * Usage:
 *   node scripts/check-migration-rls.mjs
 *   node scripts/check-migration-rls.mjs --selftest
 *   node scripts/check-migration-rls.mjs --migrations-dir <scratch copy>
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = 'supabase/migrations';
const ALLOWLIST_FILE = 'scripts/migration-rls-control-plane-allowlist.json';
const BASELINE_FILE = 'scripts/migration-rls-baseline.json';
const MIN_MIGRATIONS = 150;
const MIN_PUBLIC_TABLES = 300;
// The baseline may only shrink: lower this when entries are fixed, never raise.
const BASELINE_CEILING = 23;
const CLASSES = Object.freeze([
  'GLOBAL_REFERENCE',
  'IDENTITY_CONTROL_PLANE',
  'PLATFORM_CONTROL_PLANE',
  'USER_SCOPED',
  'TENANT_CHILD_VIA_PARENT',
]);

// ---------------------------------------------------------------- SQL lexing

/** Replace comments with spaces, preserving strings and dollar quotes. */
export function stripComments(sql) {
  let out = '';
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    const two = sql.slice(i, i + 2);
    if (two === '--') {
      while (i < n && sql[i] !== '\n') i += 1;
    } else if (two === '/*') {
      let depth = 1;
      i += 2;
      while (i < n && depth > 0) {
        if (sql.slice(i, i + 2) === '/*') { depth += 1; i += 2; }
        else if (sql.slice(i, i + 2) === '*/') { depth -= 1; i += 2; }
        else i += 1;
      }
      out += ' ';
    } else if (c === "'" || c === '"') {
      const start = i;
      i += 1;
      while (i < n) {
        if (sql[i] === c && sql[i + 1] === c) i += 2;
        else if (sql[i] === c) { i += 1; break; }
        else i += 1;
      }
      out += sql.slice(start, i);
    } else if (c === '$') {
      const tag = /^\$[A-Za-z_]*\$/.exec(sql.slice(i));
      if (tag) {
        const end = sql.indexOf(tag[0], i + tag[0].length);
        const stop = end === -1 ? n : end + tag[0].length;
        out += stripCommentsInDollar(sql.slice(i, stop), tag[0]);
        i = stop;
      } else { out += c; i += 1; }
    } else { out += c; i += 1; }
  }
  return out;
}

function stripCommentsInDollar(chunk, tag) {
  if (chunk.length < tag.length * 2) return chunk;
  const body = chunk.slice(tag.length, chunk.endsWith(tag) ? -tag.length : undefined);
  const tail = chunk.endsWith(tag) ? tag : '';
  return tag + stripComments(body) + tail;
}

/** Split on top-level `;`, honouring quotes and dollar quotes. */
export function splitStatements(sql) {
  const out = [];
  let buf = '';
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    if (c === "'" || c === '"') {
      const start = i;
      i += 1;
      while (i < n) {
        if (sql[i] === c && sql[i + 1] === c) i += 2;
        else if (sql[i] === c) { i += 1; break; }
        else i += 1;
      }
      buf += sql.slice(start, i);
    } else if (c === '$') {
      const tag = /^\$[A-Za-z_]*\$/.exec(sql.slice(i));
      if (tag) {
        const end = sql.indexOf(tag[0], i + tag[0].length);
        const stop = end === -1 ? n : end + tag[0].length;
        buf += sql.slice(i, stop);
        i = stop;
      } else { buf += c; i += 1; }
    } else if (c === ';') {
      if (buf.trim()) out.push(buf.trim());
      buf = '';
      i += 1;
    } else { buf += c; i += 1; }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

const IDENT = String.raw`(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)`;
const QNAME = `${IDENT}(?:\\s*\\.\\s*${IDENT})?`;

function unquote(identifier) {
  return identifier.startsWith('"')
    ? identifier.slice(1, -1).replace(/""/g, '"')
    : identifier.toLowerCase();
}

/** `public.foo` / `"public"."Foo"` / `foo` -> { schema, name }. */
export function parseQName(text) {
  const parts = [...text.matchAll(new RegExp(IDENT, 'g'))].map((m) => unquote(m[0]));
  return parts.length === 2
    ? { schema: parts[0], name: parts[1] }
    : { schema: 'public', name: parts[0] };
}

function balancedBody(text, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'" || c === '"') {
      const q = c;
      i += 1;
      while (i < text.length && !(text[i] === q && text[i + 1] !== q)) i += text[i] === q ? 2 : 1;
    } else if (c === '(') depth += 1;
    else if (c === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(openIndex + 1, i);
    }
  }
  return text.slice(openIndex + 1);
}

function topLevelItems(body) {
  const items = [];
  let depth = 0;
  let buf = '';
  for (let i = 0; i < body.length; i += 1) {
    const c = body[i];
    if (c === "'" || c === '"') {
      const q = c;
      buf += c;
      i += 1;
      while (i < body.length && !(body[i] === q && body[i + 1] !== q)) {
        if (body[i] === q) { buf += q + q; i += 2; } else { buf += body[i]; i += 1; }
      }
      buf += body[i] ?? '';
    } else if (c === '(') { depth += 1; buf += c; }
    else if (c === ')') { depth -= 1; buf += c; }
    else if (c === ',' && depth === 0) { items.push(buf.trim()); buf = ''; }
    else buf += c;
  }
  if (buf.trim()) items.push(buf.trim());
  return items;
}

function columnNames(body) {
  const names = [];
  for (const item of topLevelItems(body)) {
    if (/^(?:constraint|primary|unique|foreign|check|exclude|like)\b/i.test(item)) continue;
    const first = new RegExp(`^(${IDENT})`).exec(item);
    if (first) names.push(unquote(first[1]));
  }
  return names;
}

// ------------------------------------------------------------ chain replay

const CREATE_TABLE = new RegExp(
  `^create\\s+(?:unlogged\\s+)?table\\s+(?:if\\s+not\\s+exists\\s+)?(${QNAME})\\s*(?=\\(|partition\\s+of|of\\b)`, 'i');
const CREATE_TEMP = /^create\s+(?:global\s+|local\s+)?(?:temp|temporary)\s+table\b/i;
const ALTER_TABLE = new RegExp(
  `^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?(${QNAME})\\s+([\\s\\S]*)$`, 'i');
const CREATE_POLICY = new RegExp(`^create\\s+policy\\s+${IDENT}\\s+on\\s+(?:only\\s+)?(${QNAME})`, 'i');
const DROP_TABLE = /^drop\s+table\s+(?:if\s+exists\s+)?([\s\S]*?)(?:\s+(?:cascade|restrict))?$/i;
const DO_BLOCK = /^do\s+(?:language\s+\w+\s+)?(\$[A-Za-z_]*\$)([\s\S]*)$/i;

function statementsOf(sql) {
  const out = [];
  for (const statement of splitStatements(stripComments(sql))) {
    const block = DO_BLOCK.exec(statement);
    if (block) {
      const tag = block[1];
      const inner = block[2].slice(0, block[2].lastIndexOf(tag));
      // Literal DDL inside a DO block is real: split the body and start each
      // piece at its first DDL keyword, dropping IF/THEN/BEGIN control flow.
      for (const piece of splitStatements(inner)) {
        const start = piece.search(/\b(?:create\s+(?:unlogged\s+|(?:global\s+|local\s+)?temp(?:orary)?\s+)?(?:table|policy)|alter\s+table|drop\s+table)\b/i);
        if (start !== -1) out.push(piece.slice(start));
      }
    } else out.push(statement);
  }
  return out;
}

/** Replay migrations -> { tables: Map<name, state> }. `files` is [{name, sql}]. */
export function replayChain(files) {
  const tables = new Map();
  const rename = (from, to) => {
    const state = tables.get(from);
    if (!state) return;
    tables.delete(from);
    tables.set(to, state);
  };
  for (const { name: file, sql } of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    for (const statement of statementsOf(sql)) {
      if (CREATE_TEMP.test(statement)) continue;
      let m = CREATE_TABLE.exec(statement);
      if (m) {
        const q = parseQName(m[1]);
        if (q.schema !== 'public') continue;
        if (tables.has(q.name)) continue; // IF NOT EXISTS re-create is a no-op
        const open = statement.indexOf('(', m[0].length);
        const cols = open === -1 ? [] : columnNames(balancedBody(statement, open));
        // `LIKE public.src` copies src's columns, including tenant_id.
        const likeTenant = open !== -1 && topLevelItems(balancedBody(statement, open)).some((item) => {
          const like = new RegExp(`^like\\s+(${QNAME})`, 'i').exec(item);
          if (!like) return false;
          const source = parseQName(like[1]);
          return source.schema === 'public' && tables.get(source.name)?.tenant === true;
        });
        tables.set(q.name, {
          createdIn: file,
          tenant: cols.includes('tenant_id') || likeTenant,
          rls: false,
          policies: 0,
        });
        continue;
      }
      m = ALTER_TABLE.exec(statement);
      if (m) {
        const q = parseQName(m[1]);
        if (q.schema !== 'public') continue;
        const state = tables.get(q.name);
        const actions = m[2];
        const renamed = new RegExp(`^rename\\s+to\\s+(${IDENT})\\s*$`, 'i').exec(actions.trim());
        if (renamed) { rename(q.name, unquote(renamed[1])); continue; }
        if (!state) continue;
        if (/\benable\s+row\s+level\s+security\b/i.test(actions)) state.rls = true;
        if (/\bdisable\s+row\s+level\s+security\b/i.test(actions)) state.rls = false;
        if (new RegExp(`\\badd\\s+column\\s+(?:if\\s+not\\s+exists\\s+)?"?tenant_id"?\\b`, 'i').test(actions)) {
          state.tenant = true;
        }
        if (/\bdrop\s+column\s+(?:if\s+exists\s+)?"?tenant_id"?\b/i.test(actions)) state.tenant = false;
        continue;
      }
      m = CREATE_POLICY.exec(statement);
      if (m) {
        const q = parseQName(m[1]);
        if (q.schema === 'public' && tables.has(q.name)) tables.get(q.name).policies += 1;
        continue;
      }
      m = DROP_TABLE.exec(statement);
      if (m) {
        for (const part of m[1].split(',')) {
          const q = parseQName(part.trim());
          if (q.schema === 'public') tables.delete(q.name);
        }
      }
    }
  }
  return tables;
}

/** Classify the replayed chain against the allowlist. Pure. */
export function findViolations(tables, allowlist) {
  const allowed = new Map(allowlist.map((entry) => [entry.table, entry]));
  const violations = [];
  for (const [table, state] of tables) {
    if (!state.rls) violations.push({ table, problem: 'no-rls' });
    else if (state.policies === 0) violations.push({ table, problem: 'no-policy' });
    if (!state.tenant && !allowed.has(table)) {
      violations.push({ table, problem: 'unclassified-no-tenant-id' });
    }
  }
  return violations.sort((a, b) =>
    a.table === b.table ? a.problem.localeCompare(b.problem) : a.table.localeCompare(b.table));
}

export function allowlistProblems(allowlist, tables) {
  const problems = [];
  const seen = new Set();
  for (const entry of allowlist) {
    const where = `allowlist entry ${JSON.stringify(entry.table)}`;
    if (typeof entry.table !== 'string' || seen.has(entry.table)) problems.push(`${where}: missing or duplicate table`);
    seen.add(entry.table);
    if (!CLASSES.includes(entry.class)) problems.push(`${where}: class must be one of ${CLASSES.join(', ')}`);
    if (typeof entry.reason !== 'string' || entry.reason.trim().length < 20) {
      problems.push(`${where}: reason must be a written justification (>= 20 chars)`);
    }
    const state = tables.get(entry.table);
    if (!state) problems.push(`${where}: table does not exist in the replayed chain (stale entry)`);
    else if (state.tenant) problems.push(`${where}: table has tenant_id, remove the exemption`);
  }
  return problems;
}

export function compareBaseline(violations, baseline) {
  const key = (v) => `${v.table}\u0000${v.problem}`;
  const current = new Set(violations.map(key));
  const known = new Set(baseline.map(key));
  return {
    added: violations.filter((v) => !known.has(key(v))),
    stale: baseline.filter((v) => !current.has(key(v))),
  };
}

// ------------------------------------------------------------------ main

function loadJson(file) {
  return JSON.parse(readFileSync(join(REPO_ROOT, file), 'utf8'));
}

function readMigrations() {
  // `--migrations-dir <path>` lets a mutation proof replay a scratch copy.
  const flag = process.argv.indexOf('--migrations-dir');
  const dir = flag === -1 ? join(REPO_ROOT, MIGRATIONS_DIR) : resolve(process.argv[flag + 1]);
  return readdirSync(dir)
    .filter((f) => /^\d{14}_.+\.sql$/.test(f))
    .map((f) => ({ name: f, sql: readFileSync(join(dir, f), 'utf8') }));
}

export function selftest() {
  const failures = [];
  const expect = (label, condition) => { if (!condition) failures.push(label); };
  const run = (sqlByFile, allow = []) => {
    const files = sqlByFile.map((sql, i) => ({ name: `2026010100000${i}_t.sql`, sql }));
    const tables = replayChain(files);
    return { tables, violations: findViolations(tables, allow) };
  };
  const probs = (r) => r.violations.map((v) => `${v.table}:${v.problem}`);

  // Negative (clean) cases.
  expect('tenant table + later RLS + policy is clean', probs(run([
    'CREATE TABLE public.a (id uuid, tenant_id uuid);',
    'ALTER TABLE public.a ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.a USING (true);',
  ])).length === 0);
  expect('quoted + IF NOT EXISTS + same migration is clean', probs(run([
    `CREATE TABLE IF NOT EXISTS "public"."Odd Name" ("tenant_id" uuid, x int);
     ALTER TABLE "public"."Odd Name" ENABLE ROW LEVEL SECURITY;
     CREATE POLICY "p q" ON "public"."Odd Name" FOR SELECT USING (true);`,
  ])).length === 0);
  expect('allowlisted control-plane table without tenant_id is clean', probs(run([
    `CREATE TABLE public.plans (id uuid);
     ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.plans USING (true);`,
  ], [{ table: 'plans' }])).length === 0);
  expect('non-public and temp tables are ignored', probs(run([
    'CREATE TABLE auth.x (id int); CREATE TEMP TABLE t (id int); CREATE TABLE audit.y (id int);',
  ])).length === 0);
  expect('dropped table is not required to have RLS', probs(run([
    'CREATE TABLE public.d (tenant_id uuid); DROP TABLE IF EXISTS public.d;',
  ])).length === 0);
  expect('comments and string literals do not create tables', probs(run([
    "-- CREATE TABLE public.c (id int);\n/* CREATE TABLE public.c2 (id int); */ SELECT 'CREATE TABLE public.c3 (id int)';",
  ])).length === 0);
  expect('rename carries RLS state', probs(run([
    `CREATE TABLE public.o (tenant_id uuid); ALTER TABLE public.o ENABLE ROW LEVEL SECURITY;
     CREATE POLICY p ON public.o USING (true); ALTER TABLE public.o RENAME TO n;`,
  ])).length === 0);
  expect('LIKE inherits tenant_id from its source table', probs(run([
    `CREATE TABLE public.src (id int, tenant_id uuid); ALTER TABLE public.src ENABLE ROW LEVEL SECURITY;
     CREATE POLICY p ON public.src USING (true);
     CREATE TABLE IF NOT EXISTS public.cpy (LIKE public.src INCLUDING DEFAULTS);
     ALTER TABLE public.cpy ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.cpy USING (true);`,
  ])).length === 0);
  expect('tenant_id added later counts', probs(run([
    `CREATE TABLE public.l (id int); ALTER TABLE public.l ADD COLUMN tenant_id uuid;
     ALTER TABLE public.l ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.l USING (true);`,
  ])).length === 0);

  // Positive (violating) cases: each must be reported.
  expect('table without RLS is flagged', probs(run([
    'CREATE TABLE public.b (tenant_id uuid);',
  ])).includes('b:no-rls'));
  expect('RLS without a policy is flagged', probs(run([
    'CREATE TABLE public.c (tenant_id uuid); ALTER TABLE public.c ENABLE ROW LEVEL SECURITY;',
  ])).includes('c:no-policy'));
  expect('missing tenant_id without allowlist is flagged', probs(run([
    `CREATE TABLE public.e (id int); ALTER TABLE public.e ENABLE ROW LEVEL SECURITY;
     CREATE POLICY p ON public.e USING (true);`,
  ])).includes('e:unclassified-no-tenant-id'));
  expect('quoted table without RLS is flagged', probs(run([
    'CREATE TABLE IF NOT EXISTS "public"."Q" ("tenant_id" uuid);',
  ])).includes('Q:no-rls'));
  expect('RLS then DISABLE is flagged', probs(run([
    `CREATE TABLE public.f (tenant_id uuid); ALTER TABLE public.f ENABLE ROW LEVEL SECURITY;
     CREATE POLICY p ON public.f USING (true); ALTER TABLE public.f DISABLE ROW LEVEL SECURITY;`,
  ])).includes('f:no-rls'));
  expect('literal DDL inside a DO block is seen', probs(run([
    "DO $$ BEGIN IF NOT EXISTS (SELECT 1) THEN CREATE TABLE public.g (tenant_id uuid); END IF; END $$;",
  ])).includes('g:no-rls'));
  expect('unqualified CREATE TABLE is public', probs(run([
    'CREATE TABLE h (tenant_id uuid);',
  ])).includes('h:no-rls'));

  // Allowlist and baseline mechanics.
  const t = run(['CREATE TABLE public.k (tenant_id uuid);']).tables;
  expect('allowlist entry with tenant_id is rejected',
    allowlistProblems([{ table: 'k', class: 'GLOBAL_REFERENCE', reason: 'x'.repeat(30) }], t).length > 0);
  expect('allowlist entry with unknown class is rejected',
    allowlistProblems([{ table: 'k', class: 'ANYTHING', reason: 'x'.repeat(30) }], t).length > 0);
  expect('allowlist entry without reason is rejected',
    allowlistProblems([{ table: 'k', class: 'GLOBAL_REFERENCE', reason: '' }], t).length > 0);
  const cmp = compareBaseline([{ table: 'n', problem: 'no-rls' }], [{ table: 'old', problem: 'no-rls' }]);
  expect('new violation is not absorbed by a baseline', cmp.added.length === 1);
  expect('fixed baseline entry is reported stale', cmp.stale.length === 1);
  return failures;
}

function main() {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length > 0) {
      console.error('FAIL: migration RLS lint selftest');
      for (const failure of failures) console.error(`  ${failure}`);
      process.exit(1);
    }
    console.log('PASS: migration RLS lint selftest (positive and negative cases)');
    return;
  }

  const files = readMigrations();
  if (files.length < MIN_MIGRATIONS) {
    console.error(`FAIL: migration RLS lint scanned only ${files.length} migrations (expected >= ${MIN_MIGRATIONS})`);
    process.exit(1);
  }
  const tables = replayChain(files);
  if (tables.size < MIN_PUBLIC_TABLES) {
    console.error(`FAIL: migration RLS lint replayed only ${tables.size} public tables (expected >= ${MIN_PUBLIC_TABLES})`);
    process.exit(1);
  }
  if (!existsSync(join(REPO_ROOT, ALLOWLIST_FILE)) || !existsSync(join(REPO_ROOT, BASELINE_FILE))) {
    console.error(`FAIL: ${ALLOWLIST_FILE} and ${BASELINE_FILE} must both exist`);
    process.exit(1);
  }
  const allowlist = loadJson(ALLOWLIST_FILE).entries;
  const baseline = loadJson(BASELINE_FILE).entries;
  const problems = allowlistProblems(allowlist, tables);
  const violations = findViolations(tables, allowlist);
  const { added, stale } = compareBaseline(violations, baseline);
  if (baseline.length > BASELINE_CEILING) {
    problems.push(`baseline has ${baseline.length} entries, above its ceiling ${BASELINE_CEILING}`);
  }
  for (const v of added) problems.push(`new violation ${v.table}: ${v.problem}`);
  for (const v of stale) problems.push(`stale baseline entry ${v.table}: ${v.problem} (fixed; delete it and lower BASELINE_CEILING)`);
  if (problems.length > 0) {
    console.error('FAIL: migration RLS lint');
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(
    `PASS: migration RLS lint — ${tables.size} public tables in ${files.length} migrations, ` +
      `${allowlist.length} control-plane exemptions, ${violations.length} baselined violations`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
