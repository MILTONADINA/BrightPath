import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const original = '20260709130000_increment_usage_counter.sql';
const fix = '20261129031000_usage_counter_current_value.sql';
const TENANT = '10000000-0000-0000-0000-000000000001';
const START = '2026-09-01T00:00:00Z';
const END = '2026-09-30T23:59:59Z';

async function setup(files) {
  const db = new PGlite();
  await db.exec(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role;
      END IF;
    END $$;
    CREATE TABLE usage_counters (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      counter_key text NOT NULL,
      count_value bigint NOT NULL DEFAULT 0,
      current_value bigint NOT NULL DEFAULT 0,
      period_start timestamptz(6) NOT NULL,
      period_end timestamptz(6)
    );
    CREATE UNIQUE INDEX uq_usage_counters_tenant_key_period
      ON usage_counters (tenant_id, counter_key, period_start);
  `);
  for (const file of files) {
    await db.exec(await readFile(join(migrations, file), 'utf8'));
  }
  return db;
}

async function incrementTwice(db) {
  for (const n of [2, 3]) {
    await db.query(
      'SELECT increment_usage_counter($1, $2, $3, $4, $5)',
      [TENANT, 'whatsapp_messages', START, END, n],
    );
  }
  const { rows } = await db.query(
    'SELECT count_value::int AS count_value, current_value::int AS current_value FROM usage_counters',
  );
  return rows;
}

test('R65 increment_usage_counter adds to count_value AND current_value on insert and conflict', async () => {
  const db = await setup([original, fix]);
  try {
    assert.deepEqual(await incrementTwice(db), [
      { count_value: 5, current_value: 5 },
    ]);
  } finally {
    await db.close();
  }
});

test('R65 signature and SECURITY DEFINER are unchanged', async () => {
  const db = await setup([original, fix]);
  try {
    const { rows } = await db.query(`
      SELECT prosecdef, pg_get_function_identity_arguments(oid) AS args
      FROM pg_proc WHERE proname = 'increment_usage_counter'`);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].prosecdef, true);
    assert.equal(
      rows[0].args,
      'p_tenant_id uuid, p_counter_key text, p_period_start timestamp with time zone, p_period_end timestamp with time zone, p_increment integer',
    );
  } finally {
    await db.close();
  }
});

test('R65 the superseded function leaves current_value at 0 (defect shape)', async () => {
  const db = await setup([original]);
  try {
    assert.deepEqual(await incrementTwice(db), [
      { count_value: 5, current_value: 0 },
    ]);
  } finally {
    await db.close();
  }
});
