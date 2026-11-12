// Run: node --test supabase/migrations/tests/fr_007_risk_alerts_to_support_cues.test.mjs
// Applies the real feature-63 migrations, in order, to in-process Postgres (PGlite)
// and proves FR-007 at the database: legacy risk alerts become SUGGESTED review cues
// only, on the learner's school leaf, across tenants never, idempotently, with the
// legacy rows left in place.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const MIGRATIONS = [
  '20261110085400_lms_analytics_recognition_projections.sql',
  '20261110092308_participation_indicator_value_window_key.sql',
  '20261110092502_participation_contest_intent.sql',
  '20261110093120_risk_alerts_to_support_cues.sql',
];

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const STUDENT = '80000000-0000-4000-8000-000000000001';
const STUDENT_OTHER_TENANT = '80000000-0000-4000-8000-000000000002';
const ALERT_OK = 'c1000000-0000-4000-8000-000000000001';
const ALERT_CROSS_TENANT = 'c1000000-0000-4000-8000-000000000002';

// Minimal baseline: only the columns the migrations and the backfill read.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
  CREATE TABLE public.students (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL,
    organization_id uuid NOT NULL REFERENCES public.organizations(id)
  );
  CREATE TABLE public.risk_alerts (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL,
    student_id uuid NOT NULL REFERENCES public.students(id),
    alert_type text NOT NULL,
    severity text NOT NULL,
    title text NOT NULL,
    is_acknowledged boolean DEFAULT false,
    is_resolved boolean DEFAULT false
  );
  INSERT INTO public.tenants VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.organizations VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.students VALUES ('${STUDENT}', '${TENANT}', '${ORG}');
  INSERT INTO public.students VALUES ('${STUDENT_OTHER_TENANT}', '${OTHER_TENANT}', '${ORG}');
  INSERT INTO public.risk_alerts (id, tenant_id, student_id, alert_type, severity, title)
    VALUES ('${ALERT_OK}', '${TENANT}', '${STUDENT}', 'attendance', 'high', 'Legacy risk');
  -- Alert names a student of another tenant: must never be migrated into a cue.
  INSERT INTO public.risk_alerts (id, tenant_id, student_id, alert_type, severity, title)
    VALUES ('${ALERT_CROSS_TENANT}', '${TENANT}', '${STUDENT_OTHER_TENANT}', 'attendance', 'high', 'Mismatched');
`;

async function openDb() {
  const db = new PGlite();
  await db.exec(baseSchema);
  for (const file of MIGRATIONS) {
    await db.exec(await readFile(join(migrationsDir, file), 'utf8'));
  }
  return db;
}

const dbs = [];
after(async () => {
  for (const db of dbs) await db.close();
});

test('FR-007 legacy risk alerts become SUGGESTED review cues on the learner school leaf', async () => {
  const db = await openDb();
  dbs.push(db);
  const { rows } = await db.query(
    `SELECT tenant_id::text, organization_id::text, student_id::text, state, reviewed_by, legacy_risk_alert_id::text
       FROM public.support_cues WHERE legacy_risk_alert_id = $1`,
    [ALERT_OK],
  );
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], {
    tenant_id: TENANT,
    organization_id: ORG,
    student_id: STUDENT,
    state: 'SUGGESTED',
    reviewed_by: null,
    legacy_risk_alert_id: ALERT_OK,
  });
});

test('FR-007 no migrated cue is ever in a confirmed or dismissed state', async () => {
  const db = await openDb();
  dbs.push(db);
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM public.support_cues WHERE legacy_risk_alert_id IS NOT NULL AND state <> 'SUGGESTED'`,
  );
  assert.equal(rows[0].n, 0);
});

test('FR-007 an alert naming another tenant learner is never migrated', async () => {
  const db = await openDb();
  dbs.push(db);
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM public.support_cues WHERE legacy_risk_alert_id = $1`,
    [ALERT_CROSS_TENANT],
  );
  assert.equal(rows[0].n, 0);
});

test('FR-007 re-running the migration is idempotent and the legacy alerts are left in place', async () => {
  const db = await openDb();
  dbs.push(db);
  await db.exec(await readFile(join(migrationsDir, MIGRATIONS[3]), 'utf8'));
  const cues = await db.query(
    `SELECT count(*)::int AS n FROM public.support_cues WHERE legacy_risk_alert_id IS NOT NULL`,
  );
  assert.equal(cues.rows[0].n, 1);
  const legacy = await db.query(`SELECT count(*)::int AS n FROM public.risk_alerts`);
  assert.equal(legacy.rows[0].n, 2);
});

test('FR-007 the migrated cue table keeps RLS on for direct client roles', async () => {
  const db = await openDb();
  dbs.push(db);
  const { rows } = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.support_cues'::regclass`,
  );
  assert.equal(rows[0].relrowsecurity, true);
});
