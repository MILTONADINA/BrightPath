#!/usr/bin/env node
// INV-DATA-001/012, G4.7/G6.3 migration axis. Own one disposable PG17 cluster.
// --selftest is Docker-free admission/result-guard proof, NOT a database pass.
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { structuralComparison } from './lib/postgres-migration-structure.mjs';
import {
  ROOT,
  CHECKPOINTS,
  assertSuite,
  bootstrap,
  connect,
  migrationFiles,
  manifest,
  prismaComparison,
  replay,
  verifyLedger,
} from './lib/postgres-migration-replay.mjs';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--selftest')) {
  console.error('Usage: bash scripts/check-migration-replay.sh --postgres [--selftest]');
  process.exitCode = 2;
} else if (args[0] === '--selftest') {
  const result = spawnSync(
    process.execPath,
    [
      '--test',
      '--test-concurrency=1',
      '--test-reporter=tap',
      'scripts/migration-replay-postgres.test.mjs',
    ],
    { cwd: ROOT, encoding: 'utf8' }
  );
  process.stdout.write(result.stdout ?? '');
  process.stderr.write(result.stderr ?? '');
  try {
    assertSuite(result.status, result.stdout ?? '', 8);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
} else {
  await run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

function docker(...args) {
  const result = spawnSync('docker', args, { encoding: 'utf8', timeout: 120000 });
  if (result.status !== 0)
    throw new Error(`docker ${args[0]}: ${result.error?.message ?? result.stderr.trim()}`);
  return result.stdout.trim();
}

async function run() {
  const files = migrationFiles();
  const revision = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
  if (revision.status !== 0) throw new Error('cannot bind migration proof to source commit');
  const hash = (data) => createHash('sha256').update(data).digest('hex');
  const inputs = [
    'scripts/check-migration-replay.sh',
    'scripts/run-migration-replay-postgres.mjs',
    'scripts/migration-class.postgres.test.mjs',
    'scripts/migration-replay-postgres.test.mjs',
    'scripts/lib/postgres-migration-replay.mjs',
    'scripts/lib/postgres-migration-structure.mjs',
    'scripts/lib/pglite-whole-chain-replay.mjs',
    'scripts/lib/prisma-schema-drift.mjs',
    'scripts/lib/prisma-attr-parse.mjs',
    'scripts/migration-replay-known-divergence.txt',
    'scripts/migration-replay-known-reverse-tables.txt',
    'backend/prisma/schema.prisma',
    'supabase/seed.sql',
    'supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql',
    'supabase/migrations/tests/fixtures/postgres_migration_replay_ledger_bootstrap.sql',
  ].map((name) => [name, hash(readFileSync(`${ROOT}/${name}`))]);
  console.log(
    `SOURCE: HEAD=${revision.stdout.trim()} migration_manifest_sha256=${hash(JSON.stringify(manifest(files)))} proof_inputs_sha256=${hash(JSON.stringify(inputs))}`
  );
  for (const checkpoint of CHECKPOINTS) {
    if (!files.includes(checkpoint)) throw new Error(`missing upgrade checkpoint: ${checkpoint}`);
  }
  docker('info');
  const name = `bp-job-pg-migrations-${randomBytes(8).toString('hex')}`;
  const image = 'postgres:17-alpine';
  const password = 'bp-migration-synthetic-only';
  let ownedId;
  let db;
  const removeOwned = () => {
    if (!ownedId) return;
    docker('rm', '--force', ownedId);
    const probe = spawnSync('docker', ['inspect', ownedId], { encoding: 'utf8' });
    if (probe.status !== 1 || !/no such object/i.test(probe.stderr))
      throw new Error('owned container removal was not confirmed');
    ownedId = undefined;
    console.log(`CLEANUP: removed owned container ${name}`);
  };
  const interrupt = (signal) => {
    try {
      removeOwned();
    } finally {
      process.exit(signal === 'SIGINT' ? 130 : 143);
    }
  };
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  try {
    ownedId = docker(
      'run',
      '--detach',
      '--rm',
      '--cpus=2',
      '--memory=1g',
      '--pids-limit=128',
      '--name',
      name,
      '--label',
      'com.brightpath.verification=pg-migrations',
      '--publish',
      '127.0.0.1::5432',
      '--env',
      'POSTGRES_USER=postgres',
      '--env',
      `POSTGRES_PASSWORD=${password}`,
      '--env',
      'POSTGRES_DB=bp_migration_empty',
      image
    );
    console.log(`OWNED: ${name} id=${ownedId}`);
    const port = docker('port', ownedId, '5432/tcp').match(/^127\.0\.0\.1:(\d+)$/)?.[1];
    if (!port) throw new Error('owned PostgreSQL must publish only a random loopback port');
    const base = `postgresql://postgres:${password}@127.0.0.1:${port}/`;
    let ready = false;
    for (let attempt = 0; attempt < 45; attempt++) {
      const probe = spawnSync('docker', [
        'exec',
        ownedId,
        'pg_isready',
        '-h',
        '127.0.0.1',
        '-U',
        'postgres',
        '-d',
        'bp_migration_empty',
      ]);
      if (probe.status === 0) {
        ready = true;
        break;
      }
      await delay(1000);
    }
    if (!ready) throw new Error('owned PostgreSQL 17 did not become ready');
    const imageId = docker('inspect', '--format', '{{.Image}}', ownedId);
    console.log(`ENGINE: ${image} ${imageId}`);
    const url = `${base}bp_migration_empty`;
    db = await connect(url);
    await bootstrap(db);
    let start = 0;
    for (const [index, checkpoint] of CHECKPOINTS.entries()) {
      const end = files.indexOf(checkpoint);
      await replay(db, files.slice(start, end));
      await verifyLedger(db, files.slice(0, end));
      await db.end();
      db = undefined;
      docker(
        'exec',
        ownedId,
        'createdb',
        '-U',
        'postgres',
        '-T',
        'bp_migration_empty',
        `bp_migration_checkpoint_${index}`
      );
      db = await connect(url);
      start = end;
    }
    await replay(db, files.slice(start));
    await verifyLedger(db, files);
    await db.query(readFileSync(`${ROOT}/supabase/seed.sql`, 'utf8'));
    const seeded = await db.query(
      "SELECT count(*)::int AS n FROM public.tenants WHERE slug='demo'"
    );
    if (seeded.rows[0].n !== 1)
      throw new Error('repository seed.sql did not create exactly one demo tenant');
    console.log(
      `PASS: real PG empty replay (${files.length}/${files.length} migrations; exact ordered SHA-256 ledger; seed.sql executed)`
    );
    await prismaComparison(db);
    await structuralComparison(db, url, ROOT);
    await db.end();
    db = undefined;
    const suite = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-concurrency=1',
        '--test-reporter=tap',
        'scripts/migration-class.postgres.test.mjs',
      ],
      {
        cwd: ROOT,
        encoding: 'utf8',
        timeout: 300000,
        maxBuffer: 8 * 1024 * 1024,
        env: {
          PATH: process.env.PATH,
          TMPDIR: process.env.TMPDIR,
          BP_MIGRATION_PROOF_BASE: base,
        },
      }
    );
    process.stdout.write(suite.stdout ?? '');
    process.stderr.write(suite.stderr ?? '');
    assertSuite(suite.status, suite.stdout ?? '');
    console.log(
      'PASS: real PG migration classes (9/9; two tenants, sibling schools, concurrent recovery, upgrade, rollback refusal, retry and planted drift)'
    );
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    try {
      if (db) await db.end();
    } finally {
      removeOwned();
    }
  }
}
