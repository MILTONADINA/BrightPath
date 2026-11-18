import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  actualColumns,
  compare,
  expectedColumns,
  replayChain,
} from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// INV-DATA-012: replay EVERY committed migration in filename order into one
// PGlite database and compare EVERY public Prisma model and scalar column
// (name, type incl. typmod, nullability) with the replayed catalog. Failing
// migrations and mismatches are pinned in a shrink-only baseline: a new entry,
// a changed error or a stale entry (it no longer fails) all fail this test.
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const migrations = join(root, 'supabase', 'migrations');
const baseline = JSON.parse(readFileSync(join(root, 'scripts', 'pglite-whole-chain-replay-baseline.json'), 'utf8'));
const prismaText = readFileSync(join(root, 'backend', 'prisma', 'schema.prisma'), 'utf8');

const run = replayChain(migrations);
after(async () => (await run).db.close());

const key = (f) => `${f.file} :: ${f.error}`;
function sameSet(actual, pinned, what) {
  const a = new Set(actual);
  const p = new Set(pinned);
  const added = [...a].filter((x) => !p.has(x));
  const stale = [...p].filter((x) => !a.has(x));
  assert.deepEqual({ added, stale }, { added: [], stale: [] }, `${what}: new entries fail; stale entries must be removed (shrink-only)`);
}

test('INV-DATA-012 every migration replays or is a pinned, classified failure', async () => {
  const { files, failures } = await run;
  assert.ok(files.length > 600, `expected the whole chain, replayed ${files.length}`);
  for (const f of baseline.replay_failures) {
    assert.match(f.class, /^(DEFECT|CASCADE|PGLITE)$/, `${f.file} must carry a class`);
    assert.ok(f.cause && f.cause.length > 10, `${f.file} must carry a cause`);
  }
  sameSet(failures.map(key), baseline.replay_failures.map(key), 'replay failures');
});

test('INV-DATA-012 every public Prisma model and column matches the replayed schema or is pinned', async () => {
  const { db } = await run;
  const expected = expectedColumns(prismaText);
  const { mismatches, columns } = compare(expected, await actualColumns(db));
  assert.ok(expected.models.length > 1200, `every model, not a sample: ${expected.models.length}`);
  assert.ok(columns > 15000, `every column, not a sample: ${columns}`);
  assert.deepEqual(expected.skippedSchemas.every((t) => t.startsWith('auth.')), true, 'only provider-owned auth models are out of scope');
  sameSet(mismatches, baseline.mismatches, 'model/column mismatches');
});

test('INV-DATA-012 self-test: planted drift is reported, unknown Prisma types throw', async () => {
  const { db } = await run;
  await db.exec(`BEGIN;
    ALTER TABLE public.release_control_state ALTER COLUMN version DROP NOT NULL;
    ALTER TABLE public.release_control_state DROP COLUMN disabled_reason;
    ALTER TABLE public.release_profile_manifests ALTER COLUMN generation TYPE bigint;`);
  try {
    const { mismatches } = compare(expectedColumns(prismaText), await actualColumns(db));
    assert.ok(mismatches.includes('release_control_state.version: NULLABILITY want=NOT NULL got=NULL'), 'nullability drift');
    assert.ok(mismatches.some((m) => m.startsWith('release_control_state.disabled_reason: MISSING_COLUMN')), 'missing column');
    assert.ok(mismatches.includes('release_profile_manifests.generation: TYPE want=int4 got=int8'), 'type drift');
  } finally {
    await db.exec('ROLLBACK');
  }
  assert.throws(() => expectedColumns('model x {\n  id String @id @db.Mystery\n}\n'), /unmapped native type/);
  assert.throws(() => expectedColumns('model x {\n  id Wat @id\n}\n'), /unmapped Prisma type/);
});
