// Run: node --test supabase/migrations/tests/conduct_allegation_intake.test.mjs
// Applies the real conduct allegation migration to in-process Postgres (PGlite)
// and proves the database guarantees behind FR-001, FR-004 and FR-009: an
// allegation is append-only, its learner status is "allegation" only, one intake
// per (tenant, intent), an incident reference must belong to the same tenant,
// the occurred instant cannot follow the reported instant, and client roles
// read nothing.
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
const DIGEST = 'a'.repeat(64);

// Minimal parent tables with the columns the migration references.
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
    status text);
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
    .filter((f) => f.endsWith('_conduct_allegation_intake.sql'))
    .sort();
  assert.equal(files.length, 1, 'the conduct allegation migration exists');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

let intentSeq = 0;
const insertAllegation = (db, overrides = {}) => {
  intentSeq += 1;
  const row = {
    tenant_id: TENANT,
    organization_id: ORG,
    student_id: STUDENT,
    behavior_incident_id: INCIDENT,
    intent_id: `c0000000-0000-4000-8000-${String(intentSeq).padStart(12, '0')}`,
    request_digest: DIGEST,
    learner_status: 'allegation',
    narrative: 'Narrative as reported',
    reporter_user_id: USER,
    reporter_contact_permitted: true,
    occurred_at_instant: '2026-11-09T11:15:00Z',
    reported_at_instant: '2026-11-09T13:00:00Z',
    school_time_zone: 'Africa/Nairobi',
    vocabulary_version: 'vocab-2026.1',
    policy_version: 'conduct-policy-7',
    triage_status: 'screened',
    created_by: USER,
    ...overrides,
  };
  const cols = Object.keys(row);
  return db.query(
    `INSERT INTO public.conduct_allegations (${cols.join(', ')})
     VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`,
    cols.map((c) => row[c]),
  );
};

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test('FR-001 an allegation row records learner status "allegation" only', async () => {
  const db = await freshDb();
  await insertAllegation(db);
  await rejects(
    insertAllegation(db, { learner_status: 'finding' }),
    /conduct_allegations_learner_status_check|violates check constraint/,
  );
});

test('FR-001 an allegation is append-only: update and delete are refused', async () => {
  const db = await freshDb();
  await insertAllegation(db, { intent_id: 'c1000000-0000-4000-8000-000000000001' });
  await rejects(
    db.query(
      `UPDATE public.conduct_allegations SET narrative = 'rewritten'`,
    ),
    /append-only/,
  );
  await rejects(
    db.query(`DELETE FROM public.conduct_allegations`),
    /append-only/,
  );
});

test('FR-009 one intake per (tenant, intent): a replayed intent is a unique violation', async () => {
  const db = await freshDb();
  const intent = 'c2000000-0000-4000-8000-000000000001';
  await insertAllegation(db, { intent_id: intent });
  await rejects(
    insertAllegation(db, { intent_id: intent }),
    /conduct_allegations_intent_key/,
  );
});

test('FR-004 the occurred instant cannot follow the reported instant', async () => {
  const db = await freshDb();
  await rejects(
    insertAllegation(db, {
      occurred_at_instant: '2026-11-10T00:00:00Z',
      reported_at_instant: '2026-11-09T00:00:00Z',
    }),
    /conduct_allegations_occurred_before_reported/,
  );
});

test('FR-004 an allegation may reference only an incident of its own tenant', async () => {
  const db = await freshDb();
  await rejects(
    insertAllegation(db, { behavior_incident_id: OTHER_INCIDENT }),
    /conduct_allegations_incident_tenant_fk/,
  );
});

test('FR-004 a blank narrative and a missing policy version are refused', async () => {
  const db = await freshDb();
  await rejects(
    insertAllegation(db, { narrative: '   ' }),
    /conduct_allegations_narrative_check|violates check constraint/,
  );
  await rejects(
    insertAllegation(db, { policy_version: '' }),
    /conduct_allegations_policy_version_check|violates check constraint/,
  );
});

test('FR-008 RLS is enabled and client roles read no allegation rows', async () => {
  const db = await freshDb();
  await insertAllegation(db);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'conduct_allegations'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  // Supabase grants table privileges to anon by default; RLS must still deny.
  await db.exec('GRANT SELECT ON public.conduct_allegations TO anon');
  await db.exec('SET ROLE anon');
  const seen = await db.query(
    `SELECT count(*)::int AS n FROM public.conduct_allegations`,
  );
  assert.equal(seen.rows[0].n, 0);
});
