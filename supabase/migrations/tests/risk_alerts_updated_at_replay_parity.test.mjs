// Run: node --test supabase/migrations/tests/risk_alerts_updated_at_replay_parity.test.mjs (also run by scripts/run-migration-regression-gate.sh)
// Replay parity for risk_alerts.updated_at (ADR-008). The baseline CREATE
// TABLE ends at created_at, but RiskAlertsService and AnalyticsRiskService
// write updated_at. A from-empty replay must still accept those writes.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(here, '..', '20261106120000_risk_alerts_updated_at_replay_parity.sql');

// Mirrors the baseline CREATE TABLE for risk_alerts (no updated_at column).
const BASELINE_RISK_ALERTS = `
  CREATE TABLE public.risk_alerts (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    student_id UUID NOT NULL,
    alert_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    is_acknowledged BOOLEAN DEFAULT false,
    acknowledged_by UUID,
    acknowledged_at TIMESTAMPTZ(6),
    is_resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMPTZ(6),
    created_at TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT risk_alerts_pkey PRIMARY KEY (id)
  );
`;

// Same write shape as RiskAlertsService.acknowledge (updated_at included).
const ACKNOWLEDGE_SQL = `
  INSERT INTO public.risk_alerts (id, tenant_id, student_id, alert_type, severity, title)
  VALUES ('00000000-0000-0000-0000-000000000001',
          '00000000-0000-0000-0000-0000000000a1',
          '00000000-0000-0000-0000-0000000000b1',
          'attendance', 'high', 'Low attendance');
  UPDATE public.risk_alerts
     SET is_acknowledged = true, acknowledged_at = now(), updated_at = now()
   WHERE id = '00000000-0000-0000-0000-000000000001';
`;

async function replay(migrationRuns) {
  const migrationSql = await readFile(migrationPath, 'utf8');
  const db = new PGlite();
  try {
    await db.exec(BASELINE_RISK_ALERTS);
    for (let i = 0; i < migrationRuns; i += 1) await db.exec(migrationSql);
    await db.exec(ACKNOWLEDGE_SQL);
    const columns = await db.query(
      "SELECT data_type, column_default FROM information_schema.columns " +
        "WHERE table_schema = 'public' AND table_name = 'risk_alerts' " +
        "AND column_name = 'updated_at'",
    );
    const row = await db.query(
      "SELECT updated_at FROM public.risk_alerts WHERE id = '00000000-0000-0000-0000-000000000001'",
    );
    return { columns: columns.rows, row: row.rows };
  } finally {
    await db.close();
  }
}

test('the baseline alone rejects the updated_at write (the gap is real)', async () => {
  const db = new PGlite();
  try {
    await db.exec(BASELINE_RISK_ALERTS);
    await assert.rejects(db.exec(ACKNOWLEDGE_SQL), /updated_at/);
  } finally {
    await db.close();
  }
});

test('a from-empty replay accepts the updated_at write the service issues', async () => {
  const { row } = await replay(1);
  assert.equal(row.length, 1);
  assert.notEqual(row[0].updated_at, null);
});

test('is idempotent: re-running it on a migrated schema is a no-op', async () => {
  const { row } = await replay(2);
  assert.equal(row.length, 1);
});

test('adds updated_at as timestamptz defaulting to the current time', async () => {
  const { columns } = await replay(1);
  assert.equal(columns.length, 1);
  assert.equal(columns[0].data_type, 'timestamp with time zone');
  assert.match(columns[0].column_default, /CURRENT_TIMESTAMP/i);
});
