// Run: node --test supabase/migrations/tests/employment_safeguarding_reports.test.mjs
// Applies the real migrations to PGlite and proves the FR-016 / US-16.1 database
// guarantees: a safeguarding report is its own record (one per reporter intent), its
// urgency is a closed set, an escalation belongs to a report of the same school,
// evidence custody is recorded as a pair or not at all, both tables are append-only,
// and RLS is on.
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
const OTHER_ORG = '70000000-0000-4000-8000-000000000002';
const STAFF = '80000000-0000-4000-8000-000000000001';
const REPORT = 'b0000000-0000-4000-8000-000000000001';
const REPORTER = '90000000-0000-4000-8000-000000000001';
const LEAD = '90000000-0000-4000-8000-000000000002';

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
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}'), ('${OTHER_ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  for (const name of [
    '20261110084246_employment_protected_transitions.sql',
    '20261112065728_16_employment_safeguarding_reports.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  return db;
}

function insertReport(db, intent, overrides = {}) {
  const row = { id: null, urgency: 'urgent', summary: 'Short concern summary', ...overrides };
  return db.query(
    `INSERT INTO public.employment_safeguarding_reports
       (id, tenant_id, organization_id, reporter_staff_id, reporter_user_id, intent_id, summary_short, urgency)
     VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6, $7, $8)`,
    [row.id, TENANT, ORG, STAFF, REPORTER, intent, row.summary, row.urgency],
  );
}

function insertEscalation(db, intent, overrides = {}) {
  const row = { org: ORG, custodyRef: null, custodian: null, ...overrides };
  return db.query(
    `INSERT INTO public.employment_safeguarding_escalations
       (tenant_id, organization_id, report_id, intent_id, route_ref, reason_ref, escalated_by,
        evidence_custody_ref, evidence_custodian_user_id)
     VALUES ($1, $2, $3, $4, 'route-1', 'reason-1', $5, $6, $7)`,
    [TENANT, row.org, REPORT, intent, LEAD, row.custodyRef, row.custodian],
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

test('US-16.1 one safeguarding report per reporter intake intent, with a closed urgency set', async () => {
  const db = await migrated();
  await insertReport(db, 'f7000000-0000-4000-8000-000000000001');
  await rejects(
    insertReport(db, 'f7000000-0000-4000-8000-000000000001'),
    /employment_safeguarding_reports_intent_key/,
  );
  await rejects(
    insertReport(db, 'f7000000-0000-4000-8000-000000000002', { urgency: 'auto_notify_police' }),
    /urgency_check/,
  );
  await rejects(
    insertReport(db, 'f7000000-0000-4000-8000-000000000003', { summary: '   ' }),
    /summary_short_check/,
  );
});

test('FR-016 an escalation belongs to a report of the same school', async () => {
  const db = await migrated();
  await insertReport(db, 'f7000000-0000-4000-8000-000000000004', { id: REPORT });
  await rejects(
    insertEscalation(db, 'f7100000-0000-4000-8000-000000000001', { org: OTHER_ORG }),
    /employment_safeguarding_escalations_report_fk/,
  );
  await insertEscalation(db, 'f7100000-0000-4000-8000-000000000002');
});

test('FR-016 evidence custody is recorded as a pair or not at all', async () => {
  const db = await migrated();
  await insertReport(db, 'f7000000-0000-4000-8000-000000000005', { id: REPORT });
  await rejects(
    insertEscalation(db, 'f7100000-0000-4000-8000-000000000003', { custodyRef: 'custody-1' }),
    /employment_safeguarding_escalations_custody_pair/,
  );
  await insertEscalation(db, 'f7100000-0000-4000-8000-000000000004', {
    custodyRef: 'custody-1',
    custodian: LEAD,
  });
});

test('FR-016 the tables have no complaint, provider or notification column', async () => {
  const db = await migrated();
  const cols = await db.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_name IN ('employment_safeguarding_reports', 'employment_safeguarding_escalations')`,
  );
  const names = cols.rows.map((r) => r.column_name);
  for (const forbidden of ['complaint_id', 'category', 'provider', 'notified_at', 'external_contact']) {
    assert.ok(!names.includes(forbidden), `unexpected column ${forbidden}`);
  }
});

test('FR-016 reports and escalations are append-only and RLS is on', async () => {
  const db = await migrated();
  await insertReport(db, 'f7000000-0000-4000-8000-000000000006', { id: REPORT });
  await insertEscalation(db, 'f7100000-0000-4000-8000-000000000005');
  await rejects(db.query(`UPDATE public.employment_safeguarding_reports SET urgency = 'routine'`), /append-only/);
  await rejects(db.query(`DELETE FROM public.employment_safeguarding_escalations`), /append-only/);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class
      WHERE relname IN ('employment_safeguarding_reports', 'employment_safeguarding_escalations')`,
  );
  assert.deepEqual(rls.rows.map((r) => r.relrowsecurity), [true, true]);
});
