// Run: node --test supabase/migrations/tests/lms_analytics_recognition_projections.test.mjs
// Applies the real feature-63 migration to in-process Postgres (PGlite) and proves
// the database-level guards behind BP-BLUEPRINT-0669/0670/0671-001: ranking criteria
// and self-approval are refused, awards and audience history are append-only, a
// confirmed cue needs a reviewer, a contest needs a complete review, and RLS is on.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const MIGRATION = '20261110124004_lms_analytics_recognition_projections.sql';
const openDbs = [];


const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const STUDENT = '80000000-0000-4000-8000-000000000001';
const TEACHER = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.students (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.students (id, tenant_id) VALUES ('${STUDENT}', '${TENANT}');
`;

async function freshDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const sql = await readFile(join(migrationsDir, MIGRATION), 'utf8');
  await db.exec(sql);
  return db;
}

after(async () => {
  for (const db of openDbs) await db.close();
});

async function expectReject(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

function definitionInsert({ criteriaKind = 'completion', approvedBy = APPROVER, code = 'READ-1' } = {}) {
  return db => db.query(
    `INSERT INTO public.recognition_definitions
       (tenant_id, organization_id, code, version_no, criteria, criteria_kind, audience,
        alt_text, correction_rule, consent_ref, created_by, approved_by, approved_at,
        effective_from)
     VALUES ($1, $2, $3, 1, '{}'::jsonb, $4, 'learner_and_authorised_staff',
        'Completed three reading tasks on time', 'Correct by a new version', 'consent-1',
        $5, $6, CASE WHEN $6::uuid IS NULL THEN NULL ELSE now() END, now() - interval '1 day')
     RETURNING id`,
    [TENANT, ORG, code, criteriaKind, TEACHER, approvedBy],
  );
}

test('FR-009 the database refuses ranking criteria and self-approval of a recognition rule', async () => {
  const db = await freshDb();
  await expectReject(definitionInsert({ criteriaKind: 'leaderboard' })(db), /check constraint/);
  await expectReject(definitionInsert({ approvedBy: TEACHER, code: 'READ-2' })(db), /check constraint/);
  const ok = await definitionInsert({ code: 'READ-3' })(db);
  assert.equal(ok.rows.length, 1);
});

test('FR-010 recognition awards and audience history are append-only', async () => {
  const db = await freshDb();
  const def = await definitionInsert({ code: 'READ-4' })(db);
  const awardId = '90000000-0000-4000-8000-000000000001';
  await db.query(
    `INSERT INTO public.recognition_awards
       (id, tenant_id, organization_id, definition_id, student_id, version_no, intent_id, state, created_by)
     VALUES ($1, $2, $3, $4, $5, 1, '95000000-0000-4000-8000-000000000001', 'PUBLISHED', $6)`,
    [awardId, TENANT, ORG, def.rows[0].id, STUDENT, TEACHER],
  );
  await db.query(
    `INSERT INTO public.recognition_audience_history
       (tenant_id, organization_id, award_id, audience, permitted_from)
     VALUES ($1, $2, $3, 'learner_and_authorised_staff', now())`,
    [TENANT, ORG, awardId],
  );
  await expectReject(db.query(`UPDATE public.recognition_awards SET state = 'CORRECTED'`), /append-only/);
  await expectReject(db.query(`DELETE FROM public.recognition_awards`), /append-only/);
  await expectReject(db.query(`UPDATE public.recognition_audience_history SET audience = 'x'`), /append-only/);
});

test('FR-005 a support cue cannot be confirmed without a reviewer and starts SUGGESTED', async () => {
  const db = await freshDb();
  const cue = await db.query(
    `INSERT INTO public.support_cues
       (tenant_id, organization_id, student_id, reason_codes, sources, limits)
     VALUES ($1, $2, $3, ARRAY['FORUM_SOURCE_MISSING'], '["assignments"]'::jsonb, 'Forum data missing')
     RETURNING state`,
    [TENANT, ORG, STUDENT],
  );
  assert.equal(cue.rows[0].state, 'SUGGESTED');
  await expectReject(
    db.query(`UPDATE public.support_cues SET state = 'CONFIRMED_BY_HUMAN'`),
    /check constraint/,
  );
  await db.query(
    `UPDATE public.support_cues SET state = 'CONFIRMED_BY_HUMAN', reviewed_by = $1, reviewed_at = now()`,
    [TEACHER],
  );
});

test('FR-003 a contest is OPEN until a reviewer records the outcome', async () => {
  const db = await freshDb();
  const def = await db.query(
    `INSERT INTO public.participation_indicator_definitions
       (tenant_id, organization_id, code, version_no, inputs, window_days, formula_ref,
        permitted_use, effective_from)
     VALUES ($1, $2, 'SUBMITTED-ON-TIME', 1, '[]'::jsonb, 14, 'count/v1',
        'teacher review of raw counts', now())
     RETURNING id`,
    [TENANT, ORG],
  );
  const value = await db.query(
    `INSERT INTO public.participation_indicator_values
       (tenant_id, organization_id, definition_id, student_id, window_start, window_end,
        value, completeness)
     VALUES ($1, $2, $3, $4, now() - interval '14 days', now(), 3,
        '{"present":["assignments"],"missing":["forum"],"stale":[]}'::jsonb)
     RETURNING id`,
    [TENANT, ORG, def.rows[0].id, STUDENT],
  );
  await expectReject(
    db.query(
      `INSERT INTO public.participation_contests
         (tenant_id, organization_id, value_id, raised_by, reason, state)
       VALUES ($1, $2, $3, $4, 'Count is wrong', 'REVIEWED')`,
      [TENANT, ORG, value.rows[0].id, STUDENT],
    ),
    /participation_contests_review_complete/,
  );
});

test('FR-011 every feature-63 table has row level security on', async () => {
  const db = await freshDb();
  const tables = [
    'participation_indicator_definitions',
    'participation_indicator_values',
    'participation_contests',
    'support_cues',
    'recognition_definitions',
    'recognition_awards',
    'recognition_audience_history',
  ];
  for (const table of tables) {
    const { rows } = await db.query(
      `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.${table}'::regclass`,
    );
    assert.equal(rows[0].relrowsecurity, true, `${table} must have RLS enabled`);
  }
  const files = await readdir(migrationsDir);
  assert.ok(files.includes(MIGRATION));
});
