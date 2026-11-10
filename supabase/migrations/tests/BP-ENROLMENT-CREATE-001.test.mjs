// Run: node --test supabase/migrations/tests/BP-ENROLMENT-CREATE-001.test.mjs
// Row BP-ENROLMENT-CREATE-001 (FR-021, FR-022; US-31.4). Applies the enrolment
// migrations in process and proves the database rules the operations rely on:
// a draft per intent, publication only of a configured draft through the
// intent-bearing publish function, immutable published versions, one publication
// per publish intent, and one authorization per prerequisite intent.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test, { after } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const LEARNER = '90000000-0000-4000-8000-000000000001';
const COHORT_VERSION = '80000000-0000-4000-8000-000000000009';
const CALENDAR = '20000000-0000-4000-8000-000000000001';
const ACTOR = 'b0000000-0000-4000-8000-000000000001';

// Parent tables carry only the columns and unique keys the migrations reference.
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
    CONSTRAINT idx_students_tenant_org_identity UNIQUE (tenant_id, organization_id, id));
  CREATE TABLE public.academic_cohort_versions (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL,
    calendar_version_id uuid NOT NULL,
    status text NOT NULL,
    CONSTRAINT academic_cohort_versions_scope_key UNIQUE (tenant_id, organization_id, id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${SCHOOL}', '${TENANT}');
  INSERT INTO public.students (id, tenant_id, organization_id)
    VALUES ('${LEARNER}', '${TENANT}', '${SCHOOL}');
  INSERT INTO public.academic_cohort_versions (id, tenant_id, organization_id, calendar_version_id, status)
    VALUES ('${COHORT_VERSION}', '${TENANT}', '${SCHOOL}', '${CALENDAR}', 'published');
`;

const migrations = [
  '20261110122500_enrolment_create_boundaries.sql',
  '20261110122600_enrolment_policy_intents.sql',
  '20261110122700_enrolment_prerequisite_intents.sql',
];

const db = new PGlite();
after(() => db.close());

await db.exec(parents);
for (const name of migrations) {
  await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
}

const DRAFT_A = '11111111-1111-4111-8111-111111111111';
const DRAFT_B = '22222222-2222-4222-8222-222222222222';
const INTENT_A = 'a1111111-1111-4111-8111-111111111111';
const INTENT_B = 'b2222222-2222-4222-8222-222222222222';
const PUBLISH_A = 'c3333333-3333-4333-8333-333333333333';
const PUBLISH_B = 'd4444444-4444-4444-8444-444444444444';
const DIGEST = 'e'.repeat(64);

async function draft(id, intent, kinds = ['ACCEPTED_OFFER'], versionNo = 1) {
  await db.query(
    `INSERT INTO public.enrolment_prerequisite_policy_versions
       (id, tenant_id, organization_id, version_no, status, configuration, intent_id, request_digest)
     VALUES ($1, $2, $3, $4, 'draft', $5, $6, $7)`,
    [id, TENANT, SCHOOL, versionNo, { prerequisite_kinds: kinds }, intent, DIGEST],
  );
}

async function publish(id, publishIntent) {
  await db.query(
    'SELECT public.enrolment_prerequisite_policy_publish($1, $2, $3, $4, $5)',
    [TENANT, SCHOOL, id, ACTOR, publishIntent],
  );
}

async function rejection(promise) {
  try {
    await promise;
  } catch (error) {
    return String(error.message);
  }
  return null;
}

test('BP-ENROLMENT-CREATE-001: a draft is unique per tenant and intent', async () => {
  await draft(DRAFT_A, INTENT_A);
  const message = await rejection(draft(DRAFT_B, INTENT_A, ['ACCEPTED_OFFER'], 2));
  assert.match(message ?? '', /uq_enrolment_prereq_policy_draft_intent|duplicate key/);
});

test('BP-ENROLMENT-CREATE-001: publish requires a configured draft and stamps its publish intent', async () => {
  const EMPTY = '77777777-7777-4777-8777-777777777777';
  await draft(EMPTY, 'a7777777-7777-4777-8777-777777777777', [], 9);
  const empty = await rejection(publish(EMPTY, PUBLISH_A));
  assert.match(empty ?? '', /enrolment\.policy_not_configured/);
  const { rows: stillDraft } = await db.query(
    `SELECT status FROM public.enrolment_prerequisite_policy_versions WHERE id = $1`,
    [EMPTY],
  );
  assert.deepEqual(stillDraft, [{ status: 'draft' }]);

  await publish(DRAFT_A, PUBLISH_A);
  const { rows } = await db.query(
    `SELECT status, publish_intent_id FROM public.enrolment_prerequisite_policy_versions WHERE id = $1`,
    [DRAFT_A],
  );
  assert.deepEqual(rows[0], { status: 'published', publish_intent_id: PUBLISH_A });
});

test('BP-ENROLMENT-CREATE-001: a second publication supersedes the first and the published configuration is immutable', async () => {
  await draft(DRAFT_B, INTENT_B, ['ADMISSION_TEST'], 2);
  await publish(DRAFT_B, PUBLISH_B);
  const { rows } = await db.query(
    `SELECT id, status FROM public.enrolment_prerequisite_policy_versions
      WHERE id IN ($1, $2) ORDER BY version_no`,
    [DRAFT_A, DRAFT_B],
  );
  assert.deepEqual(rows.map((r) => r.status), ['superseded', 'published']);

  const edit = await rejection(
    db.query(
      `UPDATE public.enrolment_prerequisite_policy_versions
          SET configuration = $2 WHERE id = $1`,
      [DRAFT_A, { prerequisite_kinds: ['SOMETHING_ELSE'] }],
    ),
  );
  assert.match(edit ?? '', /enrolment\.policy_immutable/);
});

test('BP-ENROLMENT-CREATE-001: one publication per publish intent', async () => {
  await draft('55555555-5555-4555-8555-555555555555', 'f5555555-5555-4555-8555-555555555555', ['ACCEPTED_OFFER'], 3);
  const message = await rejection(
    publish('55555555-5555-4555-8555-555555555555', PUBLISH_B),
  );
  assert.match(message ?? '', /uq_enrolment_prereq_policy_publish_intent|duplicate key/);
});

test('BP-ENROLMENT-CREATE-001: the four-argument publish function is replaced, not overloaded', async () => {
  const message = await rejection(
    db.query('SELECT public.enrolment_prerequisite_policy_publish($1, $2, $3, $4)', [
      TENANT,
      SCHOOL,
      DRAFT_A,
      ACTOR,
    ]),
  );
  assert.match(message ?? '', /function public\.enrolment_prerequisite_policy_publish\(.*\) does not exist/);
});

test('BP-ENROLMENT-CREATE-001 FR-021: one authorization per prerequisite intent', async () => {
  const insert = (intent) =>
    db.query(
      `INSERT INTO public.enrolment_prerequisite_records
         (tenant_id, organization_id, learner_id, prerequisite_kind, authorized_by, intent_id, request_digest)
       VALUES ($1, $2, $3, 'ACCEPTED_OFFER', $4, $5, $6)`,
      [TENANT, SCHOOL, LEARNER, ACTOR, intent, DIGEST],
    );
  await insert('66666666-6666-4666-8666-666666666666');
  const message = await rejection(insert('66666666-6666-4666-8666-666666666666'));
  assert.match(message ?? '', /uq_enrolment_prereq_record_intent|duplicate key/);
});
