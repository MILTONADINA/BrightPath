#!/usr/bin/env node
// Backup -> fresh-restore proof for the self-host stack (roadmap P6: a nightly backup is only "working"
// when its output restores).
//
// It proves the dump a nightly run produces is restorable, not just that an archive file appeared:
//   1. creates a throwaway database inside the running self-host database container and seeds synthetic rows;
//   2. dumps it with the same client flags the nightly backup uses (pg_dump, custom format, --no-owner);
//   3. restores that dump into a second, fresh throwaway database;
//   4. compares per-table row counts, source against restored.
//
// Both databases are created here with a unique name and dropped afterwards. The stack's own databases are
// never written to, and no hosted Supabase, Vercel, Stripe or production service is contacted: psql, pg_dump
// and pg_restore run inside the local container over its own socket. No password, key or .env file is read.
//
// Skips with a printed reason (never silently) when Docker is absent, the daemon is unreachable, or no
// self-host database container is running. BP_BACKUP_TEST_DB_CONTAINER=<name> names the container
// explicitly; BP_BACKUP_TEST_DB_ADMIN (default: supabase_admin) names the dump role.
//
// Run: node --test deploy/selfhost/tests/backup-restore.test.mjs

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SELFHOST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ADMIN = process.env.BP_BACKUP_TEST_DB_ADMIN || 'supabase_admin';
const MAX_BUFFER = 256 * 1024 * 1024;

const SEED_TABLES = ['proof_schools', 'proof_learners', 'proof_attendance', 'proof_empty'];
const SEED_SQL = `
CREATE TABLE public.proof_schools (id smallint PRIMARY KEY, name text NOT NULL);
INSERT INTO public.proof_schools (id, name)
  SELECT g, 'synthetic school ' || g FROM generate_series(1, 3) g;
CREATE TABLE public.proof_learners (id integer PRIMARY KEY, school_id smallint NOT NULL, full_name text NOT NULL);
INSERT INTO public.proof_learners (id, school_id, full_name)
  SELECT g, (g % 3) + 1, 'synthetic learner ' || g FROM generate_series(1, 25) g;
CREATE TABLE public.proof_attendance (id integer PRIMARY KEY, learner_id integer NOT NULL, present boolean NOT NULL);
INSERT INTO public.proof_attendance (id, learner_id, present)
  SELECT g, (g % 25) + 1, g % 2 = 0 FROM generate_series(1, 40) g;
CREATE TABLE public.proof_empty (id integer PRIMARY KEY, note text);
CREATE INDEX proof_attendance_learner_idx ON public.proof_attendance (learner_id);
`;

function docker(args, options = {}) {
  return spawnSync('docker', args, {
    encoding: 'utf8',
    input: options.input,
    maxBuffer: MAX_BUFFER,
    timeout: options.timeout ?? 120_000,
  });
}

// A custom-format dump is binary: byte-for-byte, never decoded as text.
function dockerBinary(args, options = {}) {
  return spawnSync('docker', args, {
    input: options.input,
    maxBuffer: MAX_BUFFER,
    timeout: options.timeout ?? 120_000,
  });
}

function ok(result) {
  return result && result.status === 0 && !result.error;
}

// Human-readable failure detail without ever echoing a variable that could hold a secret.
function why(result) {
  if (!result) return 'no result';
  if (result.error) return result.error.message;
  const text = `${result.stderr || ''}${result.stdout || ''}`.trim();
  return text.split('\n').slice(-3).join(' / ') || `exit ${result.status}`;
}

function psql(container, database, sql) {
  return docker([
    'exec', '-i', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1',
    '-U', ADMIN, '-d', database, '-c', sql,
  ], { input: '' });
}

// The running database container, or a reason it cannot be used. Null container means "skip".
function locateDatabase() {
  const explicit = process.env.BP_BACKUP_TEST_DB_CONTAINER;
  if (explicit) return { container: explicit, source: 'BP_BACKUP_TEST_DB_CONTAINER' };

  const version = docker(['--version'], { timeout: 20_000 });
  if (!ok(version)) return { skip: `docker CLI is not available (${why(version)}); backup/restore proof skipped` };

  const info = docker(['info'], { timeout: 30_000 });
  if (!ok(info)) return { skip: `docker daemon is not reachable (${why(info)}); backup/restore proof skipped` };

  const found = spawnSync('docker', ['compose', 'ps', '-q', 'db'], {
    cwd: SELFHOST_DIR, encoding: 'utf8', timeout: 60_000, maxBuffer: MAX_BUFFER,
  });
  if (!ok(found)) {
    return { skip: `\`docker compose ps -q db\` failed in ${SELFHOST_DIR} (${why(found)}); backup/restore proof skipped` };
  }
  const container = (found.stdout || '').split('\n')[0].trim();
  if (!container) {
    return {
      skip: `no self-host database container is running (docker compose ps -q db is empty in ${SELFHOST_DIR}); `
        + 'start it with `docker compose up -d db`, or set BP_BACKUP_TEST_DB_CONTAINER=<name>. Backup/restore proof skipped',
    };
  }
  return { container, source: 'docker compose ps -q db' };
}

function dropDatabase(container, name) {
  psql(container, 'postgres',
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${name}'`);
  return psql(container, 'postgres', `DROP DATABASE IF EXISTS "${name}"`);
}

test('nightly backup restores into a fresh database with matching row counts', (t) => {
  const located = locateDatabase();
  if (located.skip) {
    // skip-ledger: audit-S3
    t.skip(located.skip);
    return;
  }
  const container = located.container;
  t.diagnostic(`database container: ${container} (from ${located.source})`);

  const probe = psql(container, 'postgres', 'SELECT 1');
  if (!ok(probe)) {
    // skip-ledger: audit-S3
    t.skip(`cannot query container ${container} as ${ADMIN} (${why(probe)}); backup/restore proof skipped`);
    return;
  }

  // Unique, quoted-safe names: lowercase letters, digits and underscores only.
  const stamp = `${process.pid}_${Date.now().toString(36)}`;
  const source = `bp_restore_proof_${stamp}_src`;
  const target = `bp_restore_proof_${stamp}_dst`;
  for (const name of [source, target]) {
    assert.match(name, /^[a-z][a-z0-9_]{0,62}$/, 'generated database name must be a plain identifier');
  }

  const created = [];
  const cleanup = () => {
    const leftovers = [];
    for (const name of created.reverse()) {
      if (!ok(dropDatabase(container, name))) leftovers.push(name);
    }
    if (leftovers.length > 0) {
      assert.fail(`could not drop throwaway database(s) ${leftovers.join(', ')} in ${container}; `
        + `drop them with: docker exec -i ${container} psql -U ${ADMIN} -d postgres -c 'DROP DATABASE <name>'`);
    }
  };

  t.after(cleanup);

  for (const name of [source, target]) {
    const made = psql(container, 'postgres', `CREATE DATABASE "${name}"`);
    assert.ok(ok(made), `could not create throwaway database ${name}: ${why(made)}`);
    created.push(name);
  }

  const seeded = psql(container, source, SEED_SQL);
  assert.ok(ok(seeded), `could not seed the throwaway database: ${why(seeded)}`);

  const seededCounts = new Map();
  for (const table of SEED_TABLES) {
    const count = psql(container, source, `SELECT count(*) FROM public.${table}`);
    assert.ok(ok(count), `could not count ${table} in the source database: ${why(count)}`);
    seededCounts.set(table, (count.stdout || '').trim());
  }

  // Same client flags as deploy/selfhost/backup/pg-dump-hourly.sh; the dump travels on stdout so nothing
  // is written outside this process.
  const dump = dockerBinary([
    'exec', '-i', container, 'pg_dump', '-U', ADMIN, '-d', source, '--format=custom', '--no-owner',
  ], { input: '' });
  assert.ok(ok(dump), `pg_dump failed: ${why(dump)}`);
  const dumpBytes = Buffer.isBuffer(dump.stdout) ? dump.stdout.length : 0;
  assert.ok(dumpBytes > 0, 'pg_dump produced an empty dump');

  // The target is a genuinely fresh database: the proof tables do not exist before the restore.
  const before = psql(container, target, "SELECT to_regclass('public.proof_schools') IS NULL");
  assert.ok(ok(before), `could not inspect the restore target: ${why(before)}`);
  assert.equal((before.stdout || '').trim(), 't', 'restore target was not empty before the restore');

  // pg_restore reads the custom-format dump from stdin, as `restore_dump` does in lib-db.sh.
  const restore = docker([
    'exec', '-i', container, 'pg_restore', '-U', ADMIN, '-d', target, '--no-owner',
  ], { input: dump.stdout });
  assert.ok(ok(restore), `pg_restore failed: ${why(restore)}`);

  t.diagnostic('table                 source   restored  result');
  for (const table of SEED_TABLES) {
    const count = psql(container, target, `SELECT count(*) FROM public.${table}`);
    assert.ok(ok(count), `could not count ${table} in the restored database: ${why(count)}`);
    const restored = (count.stdout || '').trim();
    const expected = seededCounts.get(table);
    t.diagnostic(`${table.padEnd(20)} ${expected.padStart(6)} ${restored.padStart(10)}  ${expected === restored ? 'ok' : 'MISMATCH'}`);
    assert.equal(restored, expected, `row count mismatch for ${table}: seeded ${expected}, restored ${restored}`);
  }
});
