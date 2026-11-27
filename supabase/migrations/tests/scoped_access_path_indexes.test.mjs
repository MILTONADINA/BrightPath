import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { readMigrationDir, replay, reviewTable } from '../../../scripts/check-migration-review.mjs';

// INV-TENANCY-030 (feature 14 FR-007), gate [73]: the scoped access-path
// index migration. A whole-chain PGlite replay must apply it cleanly, a second
// application must be a no-op, and every table it names must then carry an
// index, owned by that table, whose leading columns are its scope path.
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const migrations = join(root, 'supabase', 'migrations');
const FILE = '20261126235000_scoped_access_path_indexes.sql';
const sql = readFileSync(join(migrations, FILE), 'utf8');

const STATEMENT = /^CREATE INDEX IF NOT EXISTS ([a-z0-9_]+) ON public\.([a-z0-9_]+) \(([a-z_, ]+)\);$/gm;
const planned = [...sql.matchAll(STATEMENT)].map((m) => ({
  index: m[1],
  table: m[2],
  cols: m[3].split(',').map((c) => c.trim()),
}));

const run = replayChain(migrations);
after(async () => (await run).db.close());

test('the migration is static: only CREATE INDEX IF NOT EXISTS statements, no DO or EXECUTE', () => {
  const body = sql.replace(/^--.*$/gm, '').trim().split('\n').filter((l) => l.trim());
  assert.equal(body.length, planned.length, 'every non-comment line is one planned CREATE INDEX');
  assert.doesNotMatch(sql.replace(/^--.*$/gm, ''), /\b(?:DO|EXECUTE)\b/i);
  assert.match(sql, /^-- Forward recovery: \S/m);
  assert.equal(planned.length, 226);
  assert.equal(planned.filter((p) => p.cols.join() === 'tenant_id,organization_id').length, 215);
  assert.equal(planned.filter((p) => p.cols.join() === 'tenant_id').length, 11);
  assert.equal(new Set(planned.map((p) => p.table)).size, planned.length, 'one index per table');
  assert.equal(new Set(planned.map((p) => p.index)).size, planned.length, 'unique index names');
  for (const p of planned) {
    const suffix = p.cols.length === 2 ? '_tenant_org_idx' : '_tenant_idx';
    assert.equal(p.index, `${p.table}${suffix}`);
    assert.ok(p.index.length <= 63, `${p.index} fits NAMEDATALEN`);
  }
  assert.ok(!planned.some((p) => p.table === 'organizations_type_backup_20261117'), 'backup table is left out');
});

test('whole-chain replay applies the migration, and a second application is a no-op', async () => {
  const { db, files, failures } = await run;
  assert.ok(files.length > 600, `expected the whole chain, replayed ${files.length}`);
  assert.equal(files.at(-1) >= FILE, true);
  assert.deepEqual(failures.filter((f) => f.file === FILE), []);
  const count = async () => (await db.query(
    `SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname = 'public' AND indexname = ANY($1)`,
    [planned.map((p) => p.index)],
  )).rows[0].n;
  assert.equal(await count(), planned.length);
  await db.exec(sql);
  assert.equal(await count(), planned.length);
});

test('every listed table has its own index leading with its scope columns', async () => {
  const { db } = await run;
  const { rows } = await db.query(`
    SELECT i.relname AS index, t.relname AS table,
           array(SELECT a.attname::text FROM unnest(x.indkey::int2[]) WITH ORDINALITY k(attnum, ord)
                 JOIN pg_attribute a ON a.attrelid = x.indrelid AND a.attnum = k.attnum ORDER BY k.ord) AS cols
      FROM pg_index x
      JOIN pg_class i ON i.oid = x.indexrelid
      JOIN pg_class t ON t.oid = x.indrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
     WHERE n.nspname = 'public' AND i.relname = ANY($1)`, [planned.map((p) => p.index)]);
  const byName = new Map(rows.map((r) => [r.index, r]));
  for (const p of planned) {
    const got = byName.get(p.index);
    assert.ok(got, `${p.index} exists`);
    assert.equal(got.table, p.table, `${p.index} is on ${p.table}, not a same-named index elsewhere`);
    assert.deepEqual(got.cols, p.cols, `${p.index} leads with ${p.cols.join(', ')}`);
  }
});

test('gate [73] checker no longer reports INDEX_MISSING for any listed table', () => {
  const replayed = replay(readMigrationDir(migrations));
  const listed = new Set(planned.map((p) => p.table));
  const still = [];
  for (const t of replayed.tables.values()) {
    if (!listed.has(t.name)) continue;
    if (reviewTable(t, replayed).some((f) => f.reason === 'INDEX_MISSING')) still.push(t.name);
  }
  assert.equal([...listed].filter((t) => !replayed.tables.has(t)).length, 0, 'every listed table is replayed');
  assert.deepEqual(still, []);
});
