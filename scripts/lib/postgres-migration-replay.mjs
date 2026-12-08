// INV-DATA-001/012: real PostgreSQL adapter, never a database double.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { actualColumns, compare, expectedColumns } from './pglite-whole-chain-replay.mjs';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const MIGRATIONS = join(ROOT, 'supabase/migrations');
export const CHECKPOINTS = [
  '20261123210000_students_minimum_learner_data.sql',
  '20261204090000_batch_operations_organization_scope.sql',
];
export const FLOOR = 9;

export function migrationFiles() {
  const files = readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  validateMigrationFiles(files);
  return files;
}

export function validateMigrationFiles(files) {
  assert.ok(files.length >= 200, 'whole-chain migration corpus below 200');
  assert.ok(
    files.every((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f)),
    'invalid migration filename'
  );
  assert.equal(
    new Set(files.map((f) => f.slice(0, 14))).size,
    files.length,
    'duplicate migration version'
  );
  assert.deepEqual(files, [...files].sort(), 'migration order differs');
}

export const source = (name) => readFileSync(join(MIGRATIONS, name), 'utf8');
export const manifest = (files) =>
  files.map((name) => ({
    name,
    checksum: createHash('sha256').update(source(name)).digest('hex'),
  }));

export function assertEmpty(rows) {
  assert.deepEqual(rows, [], 'replay database is not empty');
}

export function assertLedger(expected, actual) {
  assert.deepEqual(actual, expected, 'migration ledger differs in name, order or source checksum');
}

export function assertSuite(status, output, floor = FLOOR) {
  const metric = (name) => {
    const matches = [...output.matchAll(new RegExp(`^# ${name} (\\d+)$`, 'gm'))];
    return matches.length === 1 ? Number(matches[0][1]) : NaN;
  };
  assert.ok(
    status === 0 &&
      metric('tests') >= floor &&
      metric('pass') === metric('tests') &&
      ['fail', 'cancelled', 'skipped', 'todo'].every((m) => metric(m) === 0),
    'migration-class suite is missing, shrunken or non-passing'
  );
}

export function validateTarget(url) {
  const parsed = new URL(url);
  assert.ok(
    parsed.protocol === 'postgresql:' &&
      parsed.hostname === '127.0.0.1' &&
      /^bp_migration_[a-z0-9_]+$/.test(parsed.pathname.slice(1)) &&
      parsed.search === '',
    'only a dedicated loopback bp_migration_* database is allowed'
  );
}

export async function connect(url) {
  validateTarget(url);
  const db = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 10000,
    statement_timeout: 30000,
  });
  db.on('notice', () => undefined);
  await db.connect();
  return db;
}

export async function bootstrap(db) {
  const { rows } = await db.query(`SELECT n.nspname || '.' || c.relname AS name
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_toast'
    ORDER BY 1`);
  assertEmpty(rows);
  const { rows: version } = await db.query('SHOW server_version_num');
  validateVersion(Number(version[0].server_version_num));
  await db.query(
    readFileSync(
      join(MIGRATIONS, 'tests/fixtures/r124_finance_postgres_writer_bootstrap.sql'),
      'utf8'
    )
  );
  await db.query(`CREATE SCHEMA bp_replay;
    CREATE TABLE bp_replay.ledger (ordinal integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      name text NOT NULL UNIQUE, checksum text NOT NULL);
    SET client_min_messages=warning;`);
}

export function validateVersion(version) {
  assert.ok(version >= 170000 && version < 180000, 'PostgreSQL 17 is required');
}

export async function verifyLedger(db, files) {
  const { rows } = await db.query('SELECT name, checksum FROM bp_replay.ledger ORDER BY ordinal');
  assertLedger(manifest(files), rows);
}

export async function replay(db, files) {
  for (const { name, checksum } of manifest(files)) {
    try {
      await db.query(source(name));
      await db.query('INSERT INTO bp_replay.ledger(name,checksum) VALUES ($1,$2)', [
        name,
        checksum,
      ]);
    } catch (error) {
      await db.query('ROLLBACK');
      throw new Error(`REPLAY FAILED: ${name}: ${error.code}: ${error.message}`, { cause: error });
    }
  }
}

export async function prismaComparison(db) {
  const expected = expectedColumns(
    readFileSync(resolve(ROOT, 'backend/prisma/schema.prisma'), 'utf8')
  );
  const { mismatches, columns } = compare(expected, await actualColumns(db));
  assert.ok(expected.models.length > 1200 && columns > 15000, 'Prisma comparison corpus shrank');
  assert.deepEqual(mismatches, [], 'public Prisma table/column/type/typmod/nullability drift');
  console.log(
    `PASS: real PG public Prisma comparison (${expected.models.length} models, ${columns} columns, 0 mismatches; provider auth excluded)`
  );
}
