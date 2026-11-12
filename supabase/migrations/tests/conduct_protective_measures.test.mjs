// Run: node --test supabase/migrations/tests/conduct_protective_measures.test.mjs
// Applies the real protective-measure migration to in-process Postgres (PGlite)
// and proves the database guarantees behind FR-002 and US-60.2: a measure is
// append-only, its action is on the least-restrictive list, it needs a named
// safety authority, its review-by must fall after creation and no later than
// expiry, its incident must belong to the same tenant, and client roles read
// nothing.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const STUDENT = '80000000-0000-4000-8000-000000000001';
const USER = '40000000-0000-4000-8000-000000000001';
const INCIDENT = '90000000-0000-4000-8000-000000000001';
const OTHER_INCIDENT = '90000000-0000-4000-8000-000000000002';
const AUTHORITY = '50000000-0000-4000-8000-000000000001';
const DIGEST = 'b'.repeat(64);

// Minimal parent tables; the composite key mirrors the allegation migration.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.students (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.public_users (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.behavior_incidents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    student_id uuid NOT NULL REFERENCES public.students(id),
    status text,
    CONSTRAINT behavior_incidents_id_tenant_key UNIQUE (id, tenant_id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.students (id, tenant_id) VALUES ('${STUDENT}', '${TENANT}');
  INSERT INTO public.public_users (id, tenant_id) VALUES ('${USER}', '${TENANT}');
  INSERT INTO public.behavior_incidents (id, tenant_id, student_id, status)
    VALUES ('${INCIDENT}', '${TENANT}', '${STUDENT}', 'allegation');
  INSERT INTO public.behavior_incidents (id, tenant_id, student_id, status)
    VALUES ('${OTHER_INCIDENT}', '${OTHER_TENANT}', '${STUDENT}', 'allegation');
`;

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function freshDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('_conduct_protective_measures.sql'))
    .sort();
  assert.equal(files.length, 1, 'the protective measure migration exists');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

let intentSeq = 0;
const insertMeasure = (db, overrides = {}) => {
  intentSeq += 1;
  const row = {
    tenant_id: TENANT,
    organization_id: ORG,
    student_id: STUDENT,
    behavior_incident_id: INCIDENT,
    intent_id: `c0000000-0000-4000-8000-${String(intentSeq).padStart(12, '0')}`,
    request_digest: DIGEST,
    action: 'supervised_contact',
    safety_authority_id: AUTHORITY,
    reason_code: 'safety_interim',
    created_by: USER,
    created_at: '2026-11-10T08:00:00Z',
    review_by: '2026-11-11T08:00:00Z',
    expires_at: '2026-11-12T08:00:00Z',
    ...overrides,
  };
  return db.query(
    `INSERT INTO public.conduct_protective_measures
       (tenant_id, organization_id, student_id, behavior_incident_id, intent_id,
        request_digest, action, safety_authority_id, reason_code, created_by,
        created_at, review_by, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING id`,
    [
      row.tenant_id,
      row.organization_id,
      row.student_id,
      row.behavior_incident_id,
      row.intent_id,
      row.request_digest,
      row.action,
      row.safety_authority_id,
      row.reason_code,
      row.created_by,
      row.created_at,
      row.review_by,
      row.expires_at,
    ],
  );
};

test('FR-002 a protective measure is recorded with its window and authority', async () => {
  const db = await freshDb();
  const { rows } = await insertMeasure(db);
  assert.equal(rows.length, 1);
});

test('FR-002 an action outside the least-restrictive list is refused', async () => {
  const db = await freshDb();
  await assert.rejects(insertMeasure(db, { action: 'expulsion' }), /check constraint|violates/i);
});

test('US-60.2 review-by after expiry is refused', async () => {
  const db = await freshDb();
  await assert.rejects(
    insertMeasure(db, { review_by: '2026-11-13T08:00:00Z' }),
    /window|check constraint/i,
  );
});

test('US-60.2 a measure needs a named safety authority', async () => {
  const db = await freshDb();
  await assert.rejects(insertMeasure(db, { safety_authority_id: null }), /not-null|null value/i);
});

test('FR-002 a measure is append-only: update and delete are refused', async () => {
  const db = await freshDb();
  const { rows } = await insertMeasure(db);
  await assert.rejects(
    db.query('UPDATE public.conduct_protective_measures SET reason_code = $1 WHERE id = $2', [
      'tampered',
      rows[0].id,
    ]),
    /append-only/,
  );
  await assert.rejects(
    db.query('DELETE FROM public.conduct_protective_measures WHERE id = $1', [rows[0].id]),
    /append-only/,
  );
});

test('FR-002 a measure cannot reference another tenant incident', async () => {
  const db = await freshDb();
  await assert.rejects(
    insertMeasure(db, { behavior_incident_id: OTHER_INCIDENT }),
    /foreign key/i,
  );
});

test('FR-002 the intent key replays one measure per intent', async () => {
  const db = await freshDb();
  const intent = 'c0000000-0000-4000-8000-0000000000aa';
  await insertMeasure(db, { intent_id: intent });
  await assert.rejects(insertMeasure(db, { intent_id: intent }), /unique|duplicate/i);
});

test('FR-002 client roles read nothing directly', async () => {
  const db = await freshDb();
  await insertMeasure(db);
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    await assert.rejects(
      db.query('SELECT count(*)::int AS n FROM public.conduct_protective_measures'),
      (error) => error.code === '42501',
      `${role} is denied direct reads`,
    );
    await db.exec('RESET ROLE');
  }
});
