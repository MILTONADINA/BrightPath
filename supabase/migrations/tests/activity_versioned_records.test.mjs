// Run: node --test supabase/migrations/tests/activity_versioned_records.test.mjs
// Applies the real 20261110142835_activity_versioned_records migration to in-process Postgres
// (PGlite) and proves the database guarantees behind features/feature-03-activities.md:
// intent uniqueness (FR-009), append-only versions (FR-004), same-leaf foreign keys (FR-002),
// and one PUBLISHED recognition per result (FR-005). Only the parent tables the migration
// references are stubbed; the migration file itself is applied unmodified.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATION = join(here, '..', '20261110142835_activity_versioned_records.sql');

const PARENT_STUBS = `
CREATE TABLE public.tenants (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id)
);
CREATE TABLE public.students (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  PRIMARY KEY (id),
  CONSTRAINT idx_students_tenant_org_identity UNIQUE (tenant_id, organization_id, id)
);
CREATE TABLE public.extra_curricular_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id)
);
CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
CREATE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql AS 'SELECT false';
`;

const PARTICIPATION_COLUMNS = `(tenant_id, organization_id, activity_id, learner_id, period_id, consent_ref, custody_ref,
  consent_checked_at, custody_checked_at, eligibility_checked_at, intent_id, created_by)`;

const db = new PGlite();
let tenant;
let orgA;
let orgB;
let activityA;
let learnerA;

async function enrol(db, { org, activity, learner, period, intent }) {
  const { rows } = await db.query(
    `INSERT INTO public.activity_participation_records ${PARTICIPATION_COLUMNS}
     VALUES ($1, $2, $3, $4, $5, gen_random_uuid(), gen_random_uuid(), now(), now(), now(), $6, gen_random_uuid())
     RETURNING id`,
    [tenant, org, activity, learner, period, intent],
  );
  return rows[0].id;
}

before(async () => {
  await db.exec(PARENT_STUBS);
  await db.exec(await readFile(MIGRATION, 'utf8'));
  tenant = (await db.query('INSERT INTO public.tenants DEFAULT VALUES RETURNING id')).rows[0].id;
  orgA = (await db.query('INSERT INTO public.organizations (tenant_id) VALUES ($1) RETURNING id', [tenant])).rows[0].id;
  orgB = (await db.query('INSERT INTO public.organizations (tenant_id) VALUES ($1) RETURNING id', [tenant])).rows[0].id;
  activityA = (
    await db.query(
      'INSERT INTO public.extra_curricular_activities (tenant_id, organization_id) VALUES ($1, $2) RETURNING id',
      [tenant, orgA],
    )
  ).rows[0].id;
  learnerA = (
    await db.query('INSERT INTO public.students (tenant_id, organization_id) VALUES ($1, $2) RETURNING id', [tenant, orgA])
  ).rows[0].id;
});

after(async () => {
  await db.close();
});

test('FR-009: a second event version with the same tenant and intent is refused by the database', async () => {
  const { rows } = await db.query(
    'INSERT INTO public.activity_events (tenant_id, organization_id, activity_id) VALUES ($1, $2, $3) RETURNING id',
    [tenant, orgA, activityA],
  );
  const insert = (version) =>
    db.query(
      `INSERT INTO public.activity_event_versions
        (tenant_id, organization_id, event_id, version, starts_at, ends_at, created_by, intent_id)
       VALUES ($1, $2, $3, $4, now(), now() + interval '1 hour', gen_random_uuid(), 'intent-db-schedule-01')`,
      [tenant, orgA, rows[0].id, version],
    );
  await insert(1);
  await assert.rejects(insert(2), /duplicate key/);
});

test('FR-002: a participation cannot reference an activity from a sibling school leaf (same-scope foreign key)', async () => {
  const { rows } = await db.query(
    'INSERT INTO public.extra_curricular_activities (tenant_id, organization_id) VALUES ($1, $2) RETURNING id',
    [tenant, orgB],
  );
  await assert.rejects(
    enrol(db, { org: orgA, activity: rows[0].id, learner: learnerA, period: 'term-2', intent: 'intent-db-enrol-02' }),
    /foreign key/,
  );
});

test('FR-004: result versions are append-only; an UPDATE is refused by the trigger', async () => {
  const participation = await enrol(db, {
    org: orgA,
    activity: activityA,
    learner: learnerA,
    period: 'term-1',
    intent: 'intent-db-enrol-01',
  });
  const { rows } = await db.query(
    'INSERT INTO public.activity_results (tenant_id, organization_id, participation_id) VALUES ($1, $2, $3) RETURNING id',
    [tenant, orgA, participation],
  );
  await db.query(
    `INSERT INTO public.activity_result_versions
      (tenant_id, organization_id, result_id, version, value, source_ref, recorded_by, intent_id)
     VALUES ($1, $2, $3, 1, 'Completed round 3', 'coach-sheet-7', gen_random_uuid(), 'intent-db-result-01')`,
    [tenant, orgA, rows[0].id],
  );
  await assert.rejects(
    db.query("UPDATE public.activity_result_versions SET value = 'changed' WHERE result_id = $1", [rows[0].id]),
    /append-only/,
  );
});

test('FR-005: at most one PUBLISHED recognition projection exists per result', async () => {
  const participation = await enrol(db, {
    org: orgA,
    activity: activityA,
    learner: learnerA,
    period: 'term-3',
    intent: 'intent-db-enrol-03',
  });
  const { rows } = await db.query(
    'INSERT INTO public.activity_results (tenant_id, organization_id, participation_id) VALUES ($1, $2, $3) RETURNING id',
    [tenant, orgA, participation],
  );
  const publish = (intent) =>
    db.query(
      `INSERT INTO public.activity_recognitions
        (tenant_id, organization_id, result_id, state, audience, consent_ref, consent_checked_at, published_by, intent_id)
       VALUES ($1, $2, $3, 'PUBLISHED', 'guardians-of-participants', gen_random_uuid(), now(), gen_random_uuid(), $4)`,
      [tenant, orgA, rows[0].id, intent],
    );
  await publish('intent-db-recognition-01');
  await assert.rejects(publish('intent-db-recognition-02'), /duplicate key/);
});
