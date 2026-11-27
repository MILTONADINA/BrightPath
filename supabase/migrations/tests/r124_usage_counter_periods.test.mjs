import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName =
  '20260824130000_reconcile_usage_counter_periods.sql';
const NAIROBI = '10000000-0000-0000-0000-000000000001';
const NEW_YORK = '10000000-0000-0000-0000-000000000002';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE tenants (id uuid PRIMARY KEY, timezone text);
    CREATE TABLE usage_counters (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      counter_key text NOT NULL,
      count_value bigint NOT NULL DEFAULT 0,
      current_value bigint NOT NULL DEFAULT 0,
      period_start timestamptz(6) NOT NULL,
      period_end timestamptz(6),
      created_at timestamptz(6) DEFAULT CURRENT_TIMESTAMP,
      updated_at timestamptz(6) DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX uq_usage_counters_tenant_key_period
      ON usage_counters (tenant_id, counter_key, period_start);
    INSERT INTO tenants (id, timezone) VALUES
      ('${NAIROBI}', 'Africa/Nairobi'),
      ('${NEW_YORK}', 'America/New_York');
    INSERT INTO usage_counters
      (tenant_id, counter_key, count_value, current_value, period_start)
    VALUES
      ('${NAIROBI}', 'export', 2, 3, '2026-09-01T00:00:00Z'),
      ('${NAIROBI}', 'export', 5, 7, '2026-08-31T21:00:00Z'),
      ('${NEW_YORK}', 'message_send', 11, 13, '2026-09-01T00:00:00Z'),
      ('${NEW_YORK}', 'message_send', 17, 19, '2026-09-01T04:00:00Z');
  `);
  return db;
}

test('R124 merges shifted rows into exact tenant-local month instants', async () => {
  const db = await setup();
  try {
    const migration = await readFile(join(migrations, migrationName), 'utf8');
    await db.exec(migration);
    await db.exec(migration);

    const state = await db.query(`
      SELECT tenant_id::text, counter_key, count_value, current_value,
             to_char(period_start AT TIME ZONE 'UTC',
                     'YYYY-MM-DD HH24:MI:SS') AS period_start_utc,
             to_char(period_end AT TIME ZONE 'UTC',
                     'YYYY-MM-DD HH24:MI:SS.MS') AS period_end_utc
      FROM usage_counters
      ORDER BY tenant_id
    `);
    assert.deepEqual(state.rows, [
      {
        tenant_id: NAIROBI,
        counter_key: 'export',
        count_value: 7,
        current_value: 10,
        period_start_utc: '2026-08-31 21:00:00',
        period_end_utc: '2026-09-30 20:59:59.999',
      },
      {
        tenant_id: NEW_YORK,
        counter_key: 'message_send',
        count_value: 28,
        current_value: 32,
        period_start_utc: '2026-09-01 04:00:00',
        period_end_utc: '2026-10-01 03:59:59.999',
      },
    ]);
  } finally {
    await db.close();
  }
});
