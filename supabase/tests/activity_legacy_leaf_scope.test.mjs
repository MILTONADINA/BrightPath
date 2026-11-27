// Run: node --test supabase/tests/activity_legacy_leaf_scope.test.mjs
// FR-008 (features/feature-03-activities.md, Data Model Requirements): applies the
// real *_activity_legacy_leaf_scope.sql migration to in-process Postgres (PGlite)
// over stubbed legacy parent tables and proves: the leaf organization_id is
// backfilled from the activity (tenant matched), ambiguous or unmatched rows stay
// NULL (fail closed), the composite same-scope FKs refuse a cross-leaf row, RLS
// stays enabled, and activity_assessments.photos is no longer writable.
// Only the parent tables are stubbed; the migration file is applied unmodified.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = join(here, '..', 'migrations');

async function migrationPath() {
  const names = (await readdir(MIGRATIONS)).filter((n) => /^\d{14}_(\d{2}_)?activity_legacy_leaf_scope\.sql$/.test(n));
  assert.equal(names.length, 1, 'exactly one activity_legacy_leaf_scope migration exists');
  return join(MIGRATIONS, names[0]);
}

const LEGACY_STUBS = `
CREATE TABLE public.tenants (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id)
);
CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id)
);
CREATE TABLE public.academic_years (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.extra_curricular_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id)
);
CREATE TABLE public.activity_participation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  activity_id uuid NOT NULL REFERENCES public.extra_curricular_activities(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id),
  status varchar(50) DEFAULT 'active',
  UNIQUE (activity_id, student_id, academic_year_id)
);
CREATE TABLE public.activity_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  activity_id uuid NOT NULL REFERENCES public.extra_curricular_activities(id) ON DELETE CASCADE,
  session_date date NOT NULL DEFAULT CURRENT_DATE,
  status varchar(50) NOT NULL DEFAULT 'scheduled'
);
CREATE TABLE public.activity_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  notes text,
  photos jsonb
);
`;

const db = new PGlite();
const ids = {};

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const insertId = async (sql, params) => (await one(`${sql} RETURNING id`, params)).id;

before(async () => {
  await db.exec(LEGACY_STUBS);
  ids.tenantA = await insertId('INSERT INTO public.tenants DEFAULT VALUES', []);
  ids.tenantB = await insertId('INSERT INTO public.tenants DEFAULT VALUES', []);
  ids.orgA = await insertId('INSERT INTO public.organizations (tenant_id) VALUES ($1)', [ids.tenantA]);
  ids.orgSibling = await insertId('INSERT INTO public.organizations (tenant_id) VALUES ($1)', [ids.tenantA]);
  ids.orgB = await insertId('INSERT INTO public.organizations (tenant_id) VALUES ($1)', [ids.tenantB]);
  ids.year = await insertId('INSERT INTO public.academic_years DEFAULT VALUES', []);
  const activity = (tenant, org) =>
    insertId('INSERT INTO public.extra_curricular_activities (tenant_id, organization_id) VALUES ($1, $2)', [tenant, org]);
  const student = (tenant, org) =>
    insertId('INSERT INTO public.students (tenant_id, organization_id) VALUES ($1, $2)', [tenant, org]);
  ids.activityA = await activity(ids.tenantA, ids.orgA);
  ids.activitySibling = await activity(ids.tenantA, ids.orgSibling);
  ids.activityB = await activity(ids.tenantB, ids.orgB);
  ids.studentA = await student(ids.tenantA, ids.orgA);
  ids.studentSibling = await student(ids.tenantA, ids.orgSibling);
  const participation = (tenant, activityId, studentId) =>
    insertId(
      'INSERT INTO public.activity_participation (tenant_id, activity_id, student_id, academic_year_id) VALUES ($1, $2, $3, $4)',
      [tenant, activityId, studentId, ids.year],
    );
  // Clean legacy row: learner and activity in the same leaf.
  ids.partClean = await participation(ids.tenantA, ids.activityA, ids.studentA);
  // Ambiguous: learner in a sibling leaf of the activity.
  ids.partAmbiguous = await participation(ids.tenantA, ids.activityA, ids.studentSibling);
  // Unmatched: row's tenant differs from the activity's tenant (legacy drift).
  ids.partTenantDrift = await participation(ids.tenantB, ids.activityA, ids.studentA);
  ids.sessionClean = await insertId('INSERT INTO public.activity_sessions (tenant_id, activity_id) VALUES ($1, $2)', [
    ids.tenantA,
    ids.activityA,
  ]);
  ids.sessionTenantDrift = await insertId(
    'INSERT INTO public.activity_sessions (tenant_id, activity_id) VALUES ($1, $2)',
    [ids.tenantB, ids.activityA],
  );
  ids.assessmentWithPhotos = await insertId(
    `INSERT INTO public.activity_assessments (tenant_id, photos) VALUES ($1, '["legacy.jpg"]'::jsonb)`,
    [ids.tenantA],
  );
  await db.exec(await readFile(await migrationPath(), 'utf8'));
});

after(async () => {
  await db.close();
});

const orgOf = async (table, id) => (await one(`SELECT organization_id FROM public.${table} WHERE id = $1`, [id])).organization_id;

test('FR-008: a clean legacy participation and session are backfilled with the activity leaf', async () => {
  assert.equal(await orgOf('activity_participation', ids.partClean), ids.orgA);
  assert.equal(await orgOf('activity_sessions', ids.sessionClean), ids.orgA);
});

test('FR-008: an ambiguous participation (learner in a sibling leaf) stays NULL (fail closed)', async () => {
  assert.equal(await orgOf('activity_participation', ids.partAmbiguous), null);
});

test('FR-008: a row whose tenant does not match its activity tenant stays NULL', async () => {
  assert.equal(await orgOf('activity_participation', ids.partTenantDrift), null);
  assert.equal(await orgOf('activity_sessions', ids.sessionTenantDrift), null);
});

test('FR-008: the composite FK refuses a participation stamped with a sibling leaf', async () => {
  await assert.rejects(
    db.query(
      `INSERT INTO public.activity_participation (tenant_id, organization_id, activity_id, student_id, academic_year_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [ids.tenantA, ids.orgSibling, ids.activityA, ids.studentSibling, ids.year],
    ),
    /foreign key/,
  );
});

test('FR-008: the composite FK refuses a participation whose learner is in another leaf', async () => {
  await assert.rejects(
    db.query(
      `INSERT INTO public.activity_participation (tenant_id, organization_id, activity_id, student_id, academic_year_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [ids.tenantA, ids.orgSibling, ids.activitySibling, ids.studentA, ids.year],
    ),
    /foreign key/,
  );
});

test('FR-008: the composite FK refuses a session stamped with another tenant leaf', async () => {
  await assert.rejects(
    db.query('INSERT INTO public.activity_sessions (tenant_id, organization_id, activity_id) VALUES ($1, $2, $3)', [
      ids.tenantA,
      ids.orgB,
      ids.activityA,
    ]),
    /foreign key/,
  );
});

test('FR-008: a correctly scoped session and participation are accepted', async () => {
  await db.query('INSERT INTO public.activity_sessions (tenant_id, organization_id, activity_id) VALUES ($1, $2, $3)', [
    ids.tenantA,
    ids.orgSibling,
    ids.activitySibling,
  ]);
  await db.query(
    `INSERT INTO public.activity_participation (tenant_id, organization_id, activity_id, student_id, academic_year_id)
     VALUES ($1, $2, $3, $4, $5)`,
    [ids.tenantA, ids.orgSibling, ids.activitySibling, ids.studentSibling, ids.year],
  );
});

test('FR-008: RLS stays enabled on both legacy tables', async () => {
  const { rows } = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class
     WHERE relname IN ('activity_participation', 'activity_sessions') ORDER BY relname`,
  );
  assert.deepEqual(
    rows.map((r) => [r.relname, r.relrowsecurity]),
    [
      ['activity_participation', true],
      ['activity_sessions', true],
    ],
  );
});

test('FR-008: activity_assessments.photos is no longer written; history is retained', async () => {
  await assert.rejects(
    db.query(`INSERT INTO public.activity_assessments (tenant_id, photos) VALUES ($1, '["new.jpg"]'::jsonb)`, [
      ids.tenantA,
    ]),
    /no longer written/,
  );
  await assert.rejects(
    db.query(`UPDATE public.activity_assessments SET photos = '["changed.jpg"]'::jsonb WHERE id = $1`, [
      ids.assessmentWithPhotos,
    ]),
    /no longer written/,
  );
  await db.query(`UPDATE public.activity_assessments SET notes = 'kept' WHERE id = $1`, [ids.assessmentWithPhotos]);
  const row = await one('SELECT photos FROM public.activity_assessments WHERE id = $1', [ids.assessmentWithPhotos]);
  assert.deepEqual(row.photos, ['legacy.jpg']);
});
