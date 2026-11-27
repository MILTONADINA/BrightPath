// Cap on the known-divergence lists (ADR-008, INV-DATA-001): the lists may only shrink.
// Raising a cap is a reviewed diff to this file, never a side effect of adding a line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const entries = (f) =>
  readFileSync(join(here, f), 'utf8')
    .split('\n')
    .map((l) => l.replace(/#.*$/, '').trim())
    .filter(Boolean);

const CAP_DIVERGENCE = 83;
const CAP_REVERSE_TABLES = 184;

test('known-divergence list does not exceed its cap', () => {
  const e = entries('migration-replay-known-divergence.txt');
  assert.ok(e.length <= CAP_DIVERGENCE, `${e.length} entries > cap ${CAP_DIVERGENCE}: the list MUST NOT gain entries`);
  assert.equal(new Set(e).size, e.length, 'duplicate entries');
});

test('known reverse-tables list does not exceed its cap', () => {
  const e = entries('migration-replay-known-reverse-tables.txt');
  assert.ok(e.length <= CAP_REVERSE_TABLES, `${e.length} entries > cap ${CAP_REVERSE_TABLES}: the list MUST NOT gain entries`);
  assert.equal(new Set(e).size, e.length, 'duplicate entries');
});

// Content pin: the count caps alone allow a swap (drop a fixed entry, add a new divergence).
// Every live entry must appear in the committed baseline snapshot, so a list may only shrink.
// The baseline file is never edited to admit a new entry; shrinking the lists needs no baseline change.
const baseline = JSON.parse(readFileSync(join(here, 'migration-replay-known-lists.baseline.json'), 'utf8'));

test('known-divergence entries are a subset of the committed baseline (no swaps)', () => {
  const allowed = new Set(baseline.divergence);
  const added = entries('migration-replay-known-divergence.txt').filter((l) => !allowed.has(l));
  assert.deepEqual(added, [], 'entries not in the baseline: the list MUST NOT gain entries');
});

test('known reverse-tables entries are a subset of the committed baseline (no swaps)', () => {
  const allowed = new Set(baseline.reverseTables);
  const added = entries('migration-replay-known-reverse-tables.txt').filter((l) => !allowed.has(l));
  assert.deepEqual(added, [], 'entries not in the baseline: the list MUST NOT gain entries');
});

// Honesty pin (ADR-008): Section 2 of the divergence list means "needs a hosted dump". A column
// whose table a committed migration creates with a PLAIN `CREATE TABLE` (no IF NOT EXISTS) is
// decided by the repo and belongs in Section 1. The only Section 2 exception is a table the repo
// itself says pre-existed on hosted with a different shape.
const HOSTED_PREEXISTING = new Set(['inventory_items']);
const migDir = join(here, '..', 'supabase', 'migrations');
const migrationSql = readdirSync(migDir)
  .filter((f) => f.endsWith('.sql'))
  .map((f) => readFileSync(join(migDir, f), 'utf8'));
// True when some migration's plain CREATE TABLE body itself defines `column`.
const plainCreateDefines = (table, column) =>
  migrationSql.some((sql) => {
    const m = new RegExp(`^\\s*CREATE TABLE\\s+(?:"?public"?\\.)?"?${table}"?\\s*\\(([\\s\\S]*?)\\n\\);`, 'im').exec(sql);
    return m !== null && new RegExp(`^\\s*"?${column}"?\\s`, 'm').test(m[1]);
  });

test('Section 2 (needs hosted dump) holds no column a plain CREATE TABLE already decides', () => {
  const text = readFileSync(join(here, 'migration-replay-known-divergence.txt'), 'utf8');
  const sec2 = text.slice(text.indexOf('# SECTION 2'));
  const cols = [...sec2.matchAll(/^column_mismatch public\.(\w+)\.(\w+)/gm)].map((m) => [m[1], m[2]]);
  assert.ok(cols.length > 0, 'Section 2 not found');
  const decided = cols.filter(([t, c]) => !HOSTED_PREEXISTING.has(t) && plainCreateDefines(t, c)).map(([t, c]) => `${t}.${c}`);
  assert.deepEqual(decided, [], 'move these to Section 1: a plain CREATE TABLE states them');
});
