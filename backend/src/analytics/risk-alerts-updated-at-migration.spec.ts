import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Replay parity for risk_alerts.updated_at (ADR-008). The baseline CREATE
 * TABLE ends at created_at, but RiskAlertsService and AnalyticsRiskService
 * write updated_at. A from-empty replay must still accept those writes.
 *
 * PGlite runs in a child Node process: Jest cannot load its ESM dynamic
 * imports in-process without --experimental-vm-modules.
 */
const REPO_ROOT = join(__dirname, '../../..');
const MIGRATION = join(
  REPO_ROOT,
  'supabase/migrations/20261106120000_risk_alerts_updated_at_replay_parity.sql',
);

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

const CHILD_SCRIPT = `
const { PGlite } = await import('@electric-sql/pglite');
const input = JSON.parse(process.env.REPLAY_INPUT);
const db = new PGlite();
let out;
try {
  await db.exec(input.baseline);
  for (let i = 0; i < input.migrationRuns; i += 1) {
    await db.exec(input.migrationSql);
  }
  await db.exec(input.write);
  const columns = await db.query(
    "SELECT data_type, column_default FROM information_schema.columns " +
      "WHERE table_schema = 'public' AND table_name = 'risk_alerts' " +
      "AND column_name = 'updated_at'",
  );
  const row = await db.query(
    "SELECT updated_at FROM public.risk_alerts WHERE id = '00000000-0000-0000-0000-000000000001'",
  );
  out = { ok: true, columns: columns.rows, row: row.rows };
} catch (error) {
  out = { ok: false, error: String(error && error.message) };
} finally {
  await db.close();
}
process.stdout.write(JSON.stringify(out));
`;

interface ReplayResult {
  ok: boolean;
  error?: string;
  columns: Array<{ data_type: string; column_default: string | null }>;
  row: Array<{ updated_at: string | null }>;
}

function replay(migrationRuns: number, write = ACKNOWLEDGE_SQL): ReplayResult {
  const stdout = execFileSync(
    process.execPath,
    ['--input-type=module', '-e', CHILD_SCRIPT],
    {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        ...process.env,
        REPLAY_INPUT: JSON.stringify({
          baseline: BASELINE_RISK_ALERTS,
          migrationSql: readFileSync(MIGRATION, 'utf8'),
          migrationRuns,
          write,
        }),
      },
    },
  );
  return JSON.parse(stdout) as ReplayResult;
}

describe('risk_alerts.updated_at replay parity migration', () => {
  it('a from-empty replay accepts the updated_at write the service issues', () => {
    const result = replay(1);
    expect(result.error).toBeUndefined();
    expect(result.ok).toBe(true);
    expect(result.row[0].updated_at).not.toBeNull();
  });

  it('is idempotent: re-running it on a migrated schema is a no-op', () => {
    const result = replay(2);
    expect(result.error).toBeUndefined();
    expect(result.ok).toBe(true);
  });

  it('adds updated_at as timestamptz defaulting to the current time', () => {
    const result = replay(1);
    expect(result.columns).toHaveLength(1);
    expect(result.columns[0].data_type).toBe('timestamp with time zone');
    expect(result.columns[0].column_default).toContain('CURRENT_TIMESTAMP');
  });
});
