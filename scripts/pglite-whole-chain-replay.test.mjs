// Corpus floor of scripts/lib/pglite-whole-chain-replay.mjs (gate [35], INV-DATA-001
// PGlite tier): a missing, empty or renamed migrations tree must FAIL, never replay
// nothing and compare an empty catalog. Run by gate [60].
import { mkdtempSync } from './test-temp-root.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { replayChain } from './lib/pglite-whole-chain-replay.mjs';

const scratch = () => mkdtempSync(join(tmpdir(), 'pglite-chain-floor-'));

test('a missing migrations directory fails the replay', async () => {
  await assert.rejects(replayChain(join(scratch(), 'absent')), /ENOENT/);
});

test('an empty migrations directory fails the replay', async () => {
  await assert.rejects(replayChain(scratch()), /no migration files under .*an empty chain proves nothing/);
});

test('a tree holding only non-migration files (a renamed corpus) fails the replay', async () => {
  const dir = scratch();
  writeFileSync(join(dir, 'README.md'), '# not a migration\n');
  writeFileSync(join(dir, '2026_bad_name.sql'), 'SELECT 1;\n');
  await assert.rejects(replayChain(dir), /no migration files under/);
});

test('an upTo bound before every migration fails the replay', async () => {
  const dir = scratch();
  writeFileSync(join(dir, '20260102000000_t.sql'), 'CREATE TABLE public.t (id int);\n');
  await assert.rejects(replayChain(dir, { upTo: '20260101000000_z.sql' }), /up to 20260101000000_z\.sql/);
});

test('a non-empty chain still replays (the floor admits a real corpus)', async () => {
  const dir = scratch();
  writeFileSync(join(dir, '20260101000000_t.sql'), 'CREATE TABLE public.t (id int);\n');
  writeFileSync(join(dir, 'notes.txt'), 'ignored\n');
  const { db, files, failures } = await replayChain(dir);
  try {
    assert.deepEqual(files, ['20260101000000_t.sql']);
    assert.deepEqual(failures, []);
    const { rows } = await db.query(`SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 't'`);
    assert.equal(rows[0].n, 1);
  } finally {
    await db.close();
  }
});
