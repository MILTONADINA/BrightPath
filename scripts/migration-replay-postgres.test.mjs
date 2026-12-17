// INV-DATA-001/012, INV-VERIFY-001/002: isolated replay admission and result guards.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from './test-temp-root.mjs';
import test from 'node:test';
import {
  assertEmpty,
  assertLedger,
  assertSuite,
  validateTarget,
  validateVersion,
  migrationFiles,
  validateMigrationFiles,
} from './lib/postgres-migration-replay.mjs';
import { requireStructural, structuralResult } from './lib/postgres-migration-structure.mjs';

const row = { name: '20260117000000_baseline.sql', checksum: 'a'.repeat(64) };

test('connection admission rejects remote, shared, query-overridden and non-PG targets before networking', () => {
  assert.doesNotThrow(() =>
    validateTarget('postgresql://postgres@127.0.0.1:5432/bp_migration_case')
  );
  for (const url of [
    'postgresql://postgres@remote.example.test:5432/bp_migration_case',
    'postgresql://postgres@127.0.0.1:5432/postgres',
    'postgresql://postgres@127.0.0.1:5432/bp_migration_case?host=remote.example.test',
    'https://127.0.0.1/bp_migration_case',
  ]) {
    assert.throws(() => validateTarget(url), /dedicated loopback/);
  }
});

test('engine admission requires real PostgreSQL major version 17', () => {
  assert.doesNotThrow(() => validateVersion(170001));
  for (const version of [NaN, 0, 160000, 180000])
    assert.throws(() => validateVersion(version), /PostgreSQL 17/);
});

test('structural comparison refuses missing tables, stale exceptions and new reverse tables', () => {
  const schema = 'model proof {\n id String @id @db.Uuid\n @@schema("public")\n}\n';
  const clean = structuralResult(schema, schema, {}, new Set(), new Set());
  assert.doesNotThrow(() => requireStructural(clean));
  assert.doesNotThrow(() =>
    requireStructural(
      structuralResult(schema, schema, {}, new Set(), new Set(['extra_table auth.sessions']))
    )
  ); // provider substrate is explicitly outside this tier
  for (const result of [
    structuralResult(schema, '', {}, new Set(), new Set()),
    structuralResult(schema, schema, {}, new Set(['missing_table public.old']), new Set()),
    structuralResult('', schema, {}, new Set(), new Set()),
    structuralResult(schema, schema, {}, new Set(), new Set(['extra_table public.old'])),
  ])
    assert.throws(() => requireStructural(result), /structural Prisma drift/);
});

test('structural comparison removes scratch on success and an introspection failure', () => {
  const root = mkdtempSync(join(tmpdir(), 'bp-structural-cleanup-'));
  const temp = join(root, 'temp');
  mkdirSync(temp);
  mkdirSync(join(root, 'backend/node_modules/.bin'), { recursive: true });
  mkdirSync(join(root, 'backend/prisma'), { recursive: true });
  mkdirSync(join(root, 'scripts'));
  writeFileSync(join(root, 'backend/prisma/schema.prisma'), '');
  for (const name of ['migration-replay-known-divergence.txt', 'migration-replay-known-reverse-tables.txt'])
    writeFileSync(join(root, 'scripts', name), '');
  // Only the introspector and database are stand-ins; cleanup executes the real tool.
  const introspector = join(root, 'backend/node_modules/.bin/prisma');
  for (const status of [0, 1]) {
    writeFileSync(introspector, `#!/bin/sh\nexit ${status}\n`);
    chmodSync(introspector, 0o700);
    const code = `import { structuralComparison } from ${JSON.stringify(new URL('./lib/postgres-migration-structure.mjs', import.meta.url).href)};
await structuralComparison({query: async () => ({rows: []})}, 'postgresql://fixture@localhost/unused', ${JSON.stringify(root)});`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      encoding: 'utf8', env: { ...process.env, TMPDIR: temp },
    });
    assert.equal(run.status, status, run.stdout + run.stderr);
    if (status) assert.match(run.stderr, /isolated Prisma db pull/);
    assert.deepEqual(readdirSync(temp), [], 'structural comparison leaked its scratch root');
  }
});

test('migration replay refuses a nonempty database before bootstrap', () => {
  assert.doesNotThrow(() => assertEmpty([]));
  assert.throws(() => assertEmpty([{ name: 'public.leftover' }]), /not empty/);
});

test('migration replay requires the exact ordered names and source checksums, not just a count', () => {
  assert.doesNotThrow(() => assertLedger([row], [row]));
  assert.throws(() => assertLedger([row], []), /ledger/);
  assert.throws(
    () => assertLedger([row], [{ ...row, name: '20260117000001_other.sql' }]),
    /ledger/
  );
  assert.throws(() => assertLedger([row], [{ ...row, checksum: 'b'.repeat(64) }]), /ledger/);
});

test('migration-class result guard rejects missing, failed, cancelled, skipped and todo evidence', () => {
  const complete = '# tests 9\n# pass 9\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n';
  assert.doesNotThrow(() => assertSuite(0, complete));
  assert.throws(() => assertSuite(1, complete), /suite/);
  assert.throws(() => assertSuite(0, ''), /suite/);
  assert.throws(
    () =>
      assertSuite(0, complete.replace('# tests 9', '# tests 8').replace('# pass 9', '# pass 8')),
    /suite/
  );
  for (const metric of ['fail', 'cancelled', 'skipped', 'todo']) {
    assert.throws(
      () => assertSuite(0, complete.replace(`# ${metric} 0`, `# ${metric} 1`)),
      /suite/
    );
  }
});

test('whole-chain admission retains the existing 200-file PG floor and unique version/order checks', () => {
  const files = migrationFiles();
  assert.ok(files.length >= 200);
  assert.deepEqual(files, [...files].sort());
  assert.equal(new Set(files.map((f) => f.slice(0, 14))).size, files.length);
  assert.throws(() => validateMigrationFiles(files.slice(0, 199)), /below 200/);
  assert.throws(
    () => validateMigrationFiles(['invalid.sql', ...files.slice(1)].sort()),
    /filename/
  );
  assert.throws(() => validateMigrationFiles([files[0], ...files]), /duplicate/);
  assert.throws(() => validateMigrationFiles([...files].reverse()), /order/);
});

test('PostgreSQL mode dispatches without using the shared Supabase lifecycle', () => {
  const script = readFileSync('scripts/check-migration-replay.sh', 'utf8');
  const dispatcher = script.indexOf('run-migration-replay-postgres.mjs');
  assert.ok(dispatcher > 0, 'isolated PostgreSQL dispatcher is required');
  assert.ok(
    dispatcher < script.indexOf('SELFTEST=0'),
    'dispatch must precede legacy stack handling'
  );
  const result = spawnSync(
    'bash',
    ['scripts/check-migration-replay.sh', '--postgres', '--invalid'],
    {
      encoding: 'utf8',
      timeout: 10000,
    }
  );
  assert.equal(result.status, 2, result.stdout + result.stderr);
  assert.match(result.stderr, /Usage:.*--postgres/);
});
