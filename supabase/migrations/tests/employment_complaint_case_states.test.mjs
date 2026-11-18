// Run: node --test supabase/migrations/tests/employment_complaint_case_states.test.mjs
// Applies the real migrations to PGlite and proves the FR-010/FR-021 database guarantees:
// one event per case state per complaint, one event per intent, the declared state
// vocabulary, append-only events, a foreign key to the complaint, and RLS on.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const openDbs = [];

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const STAFF = '80000000-0000-4000-8000-000000000001';
const ACTOR = '90000000-0000-4000-8000-000000000001';
const COMPLAINT = 'b0000000-0000-4000-8000-000000000001';
const INTENT = 'f0000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  // The case-state migration depends on the append-only function and the complaint
  // table, so both earlier migrations are applied first, in order.
  for (const name of [
    '20261110124003_employment_protected_transitions.sql',
    '20261110124030_employment_complaint_intake.sql',
    '20261110124047_employment_complaint_case_states.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  await db.query(
    `INSERT INTO public.employment_complaints
       (id, tenant_id, organization_id, complainant_staff_id, intent_id, category, allegation_ref)
     VALUES ($1, $2, $3, $4, $5, 'workplace_grievance', 'ref-1')`,
    [COMPLAINT, TENANT, ORG, STAFF, 'f1000000-0000-4000-8000-000000000001'],
  );
  return db;
}

function insertEvent(db, intent, kind, complaint = COMPLAINT) {
  return db.query(
    `INSERT INTO public.employment_complaint_events
       (tenant_id, organization_id, complaint_id, intent_id, event_kind, actor_user_id, reviewer_staff_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [TENANT, ORG, complaint, intent, kind, ACTOR, STAFF],
  );
}

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

after(async () => {
  for (const db of openDbs) await db.close();
});

test('FR-021 each case state can be recorded once per complaint', async () => {
  const db = await migrated();
  await insertEvent(db, INTENT, 'routed');
  await rejects(
    insertEvent(db, 'f1000000-0000-4000-8000-000000000002', 'routed'),
    /employment_complaint_events_state_key/,
  );
});

test('FR-010 a repeated intent in one tenant cannot record a second state', async () => {
  const db = await migrated();
  await insertEvent(db, INTENT, 'routed');
  await rejects(
    insertEvent(db, INTENT, 'investigation_opened'),
    /employment_complaint_events_intent_key/,
  );
});

test('FR-021 only the four declared case-state kinds are accepted', async () => {
  const db = await migrated();
  await rejects(insertEvent(db, INTENT, 'finding'), /event_kind_check/);
  await rejects(insertEvent(db, INTENT, 'sanction'), /event_kind_check/);
});

test('FR-010 case events are append-only and the table enables RLS', async () => {
  const db = await migrated();
  await insertEvent(db, INTENT, 'routed');
  await rejects(
    db.query(`UPDATE public.employment_complaint_events SET event_kind = 'appeal_opened'`),
    /append-only/,
  );
  await rejects(db.query(`DELETE FROM public.employment_complaint_events`), /append-only/);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_complaint_events'`,
  );
  assert.deepEqual(rls.rows.map((r) => r.relrowsecurity), [true]);
});

test('FR-010 an event must reference a complaint in the same tenant', async () => {
  const db = await migrated();
  await rejects(
    insertEvent(db, INTENT, 'routed', 'c0000000-0000-4000-8000-000000000009'),
    /employment_complaint_events_complaint_fk/,
  );
});
