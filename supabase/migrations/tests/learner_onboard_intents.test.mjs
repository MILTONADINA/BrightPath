// Run: node --test supabase/migrations/tests/learner_onboard_intents.test.mjs
// PROFILE-R2 Q25 and Q26 (row 50, BP-LEARNER-ONBOARD-001). Applies the two forward
// migrations in process to stub parents and proves: students.enrollment_date may be
// absent for a learner-only record and no existing row changes; the learner-keyed
// replay record is tenant-scoped, unique by tenant and intent, RLS-protected with a
// deny-direct policy, and append-only.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const LEARNER = '90000000-0000-4000-8000-000000000001';
const LEARNER_NEW = '90000000-0000-4000-8000-000000000002';
const INTENT = '40000000-0000-4000-8000-000000000001';
const ACTOR = 'b0000000-0000-4000-8000-000000000001';
const DIGEST = 'a'.repeat(64);

// Parent tables carry only the columns and unique keys the migrations reference.
// The append-only guard is the function from 20261110122500_enrolment_create_boundaries.sql
// (same body), which the replay record reuses.
const parents = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    CONSTRAINT idx_organizations_tenant_org_identity UNIQUE (tenant_id, id));
  CREATE TABLE public.students (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL,
    admission_number varchar(100) NOT NULL,
    enrollment_date date NOT NULL);
  CREATE FUNCTION public.bp_enrolment_append_only_guard()
  RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    RAISE EXCEPTION 'enrolment.append_only' USING ERRCODE = 'check_violation';
  END;
  $$;
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${SCHOOL}', '${TENANT}');
  INSERT INTO public.students (id, tenant_id, organization_id, admission_number, enrollment_date)
    VALUES ('${LEARNER}', '${TENANT}', '${SCHOOL}', 'ADM-1', '2027-01-11');
`;

async function setup() {
  const db = new PGlite();
  await db.exec(parents);
  return db;
}

async function applyMigrations(db) {
  for (const name of [
    '20261130100000_students_enrollment_date_absent_until_enrolment.sql',
    '20261130100100_learner_onboard_intents.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
}

async function expectFailure(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test('BP-LEARNER-ONBOARD-001 PROFILE-R2 Q25: enrollment_date may be absent until enrolment; existing rows are unchanged', async () => {
  const db = await setup();
  try {
    await applyMigrations(db);
    const column = await db.query(`
      SELECT is_nullable FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'students'
         AND column_name = 'enrollment_date'
    `);
    assert.deepEqual(column.rows, [{ is_nullable: 'YES' }]);
    const existing = await db.query(
      `SELECT enrollment_date::text AS d FROM public.students WHERE id = '${LEARNER}'`,
    );
    assert.deepEqual(existing.rows, [{ d: '2027-01-11' }]);
    await db.exec(`
      INSERT INTO public.students (id, tenant_id, organization_id, admission_number, enrollment_date)
        VALUES ('${LEARNER_NEW}', '${TENANT}', '${SCHOOL}', 'ADM-2', NULL);
    `);
    const learnerOnly = await db.query(
      `SELECT enrollment_date FROM public.students WHERE id = '${LEARNER_NEW}'`,
    );
    assert.deepEqual(learnerOnly.rows, [{ enrollment_date: null }]);
  } finally {
    await db.close();
  }
});

test('BP-LEARNER-ONBOARD-001 PROFILE-R2 Q26: the replay record is tenant-scoped, RLS-protected and unique by tenant and intent', async () => {
  const db = await setup();
  try {
    await applyMigrations(db);
    const rls = await db.query(`
      SELECT c.relrowsecurity AS enabled
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname = 'learner_onboard_intents'
    `);
    assert.deepEqual(rls.rows, [{ enabled: true }]);
    const policies = await db.query(`
      SELECT policyname FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'learner_onboard_intents'
    `);
    assert.deepEqual(policies.rows, [
      { policyname: 'learner_onboard_intents_deny_direct' },
    ]);
    await db.exec(`
      INSERT INTO public.learner_onboard_intents
        (tenant_id, organization_id, learner_id, intent_id, request_digest, created_by)
      VALUES ('${TENANT}', '${SCHOOL}', '${LEARNER}', '${INTENT}', '${DIGEST}', '${ACTOR}');
    `);
    await expectFailure(
      db.exec(`
        INSERT INTO public.learner_onboard_intents
          (tenant_id, organization_id, learner_id, intent_id, request_digest, created_by)
        VALUES ('${TENANT}', '${SCHOOL}', '${LEARNER}', '${INTENT}', '${DIGEST}', '${ACTOR}');
      `),
      /learner_onboard_intents_tenant_intent_key/,
    );
    // The same intent under another tenant is a different record, not a duplicate.
    await db.exec(`
      INSERT INTO public.organizations (id, tenant_id)
        VALUES ('70000000-0000-4000-8000-000000000002', '${OTHER_TENANT}');
      INSERT INTO public.students (id, tenant_id, organization_id, admission_number, enrollment_date)
        VALUES ('90000000-0000-4000-8000-000000000003', '${OTHER_TENANT}',
                '70000000-0000-4000-8000-000000000002', 'ADM-3', '2027-01-11');
      INSERT INTO public.learner_onboard_intents
        (tenant_id, organization_id, learner_id, intent_id, request_digest, created_by)
      VALUES ('${OTHER_TENANT}', '70000000-0000-4000-8000-000000000002',
              '90000000-0000-4000-8000-000000000003', '${INTENT}', '${DIGEST}', '${ACTOR}');
    `);
    const count = await db.query(
      `SELECT count(*)::int AS n FROM public.learner_onboard_intents`,
    );
    assert.deepEqual(count.rows, [{ n: 2 }]);
  } finally {
    await db.close();
  }
});

test('BP-LEARNER-ONBOARD-001 PROFILE-R2 Q26: a replay record is append-only and cannot be updated, deleted or truncated', async () => {
  const db = await setup();
  try {
    await applyMigrations(db);
    await db.exec(`
      INSERT INTO public.learner_onboard_intents
        (tenant_id, organization_id, learner_id, intent_id, request_digest, created_by)
      VALUES ('${TENANT}', '${SCHOOL}', '${LEARNER}', '${INTENT}', '${DIGEST}', '${ACTOR}');
    `);
    await expectFailure(
      db.exec(`UPDATE public.learner_onboard_intents SET request_digest = '${'b'.repeat(64)}'`),
      /enrolment\.append_only/,
    );
    await expectFailure(
      db.exec(`DELETE FROM public.learner_onboard_intents`),
      /enrolment\.append_only/,
    );
    await expectFailure(
      db.exec(`TRUNCATE public.learner_onboard_intents`),
      /enrolment\.append_only/,
    );
  } finally {
    await db.close();
  }
});
