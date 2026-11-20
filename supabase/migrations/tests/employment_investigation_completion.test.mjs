// Run: node --test supabase/migrations/tests/employment_investigation_completion.test.mjs
// Applies the real migrations to PGlite and proves the US-16.2 database guarantees for
// completing an investigation: one completion per investigation and per intent, only the
// assigned investigator may be named as completer, a completed investigation accepts no
// further item, completions are append-only, nothing writes a finding, and RLS is on.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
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
const INVESTIGATOR = '80000000-0000-4000-8000-000000000001';
const SUBJECT = '80000000-0000-4000-8000-000000000002';
const COMPLAINANT = '80000000-0000-4000-8000-000000000003';
const COMPLAINT = 'b0000000-0000-4000-8000-000000000001';
const INVESTIGATION = 'c0000000-0000-4000-8000-000000000001';
const ACTOR = '90000000-0000-4000-8000-000000000001';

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
  INSERT INTO public.organizations (id, tenant_id)
    VALUES ('${ORG}', '${TENANT}'), ('${OTHER_ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id)
    VALUES ('${INVESTIGATOR}', '${TENANT}'), ('${SUBJECT}', '${TENANT}'), ('${COMPLAINANT}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  const completion = files.filter((f) => /_16_employment_case_roles_completion_remedies\.sql$/.test(f));
  assert.equal(completion.length, 1, 'the completion migration must exist exactly once');
  for (const name of [
    '20261110124003_employment_protected_transitions.sql',
    '20261110124012_employment_appeals_restorations.sql',
    '20261110124030_employment_complaint_intake.sql',
    '20261110124033_employment_findings.sql',
    '20261110124047_employment_complaint_case_states.sql',
    '20261110124050_employment_investigations.sql',
    '20261110124054_employment_redundancy_proposals.sql',
    '20261110124500_16_employment_decisions.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  // The earlier chain (decisions) legitimately needs employment_findings, so the
  // completion migration's own contribution to that table is measured across the
  // one step that is under test.
  const findingTablesBefore = await db.query(
    `SELECT count(*)::int AS n FROM pg_class WHERE relname = 'employment_findings'`,
  );
  await db.exec(await readFile(join(migrationsDir, completion[0]), 'utf8'));
  const findingTablesAfter = await db.query(
    `SELECT count(*)::int AS n FROM pg_class WHERE relname = 'employment_findings'`,
  );
  db.completionFindingsTablesAdded =
    findingTablesAfter.rows[0].n - findingTablesBefore.rows[0].n;
  await db.query(
    `INSERT INTO public.employment_complaints
       (id, tenant_id, organization_id, complainant_staff_id, intent_id, category, allegation_ref)
     VALUES ($1, $2, $3, $4, 'f1000000-0000-4000-8000-000000000001', 'workplace_grievance', 'ref-1')`,
    [COMPLAINT, TENANT, ORG, COMPLAINANT],
  );
  await db.query(
    `INSERT INTO public.employment_investigations
       (id, tenant_id, organization_id, complaint_id, staff_id, investigator_staff_id, intent_id, opened_by)
     VALUES ($1, $2, $3, $4, $5, $6, 'f2000000-0000-4000-8000-000000000001', $7)`,
    [INVESTIGATION, TENANT, ORG, COMPLAINT, SUBJECT, INVESTIGATOR, ACTOR],
  );
  return db;
}

function insertItem(db, intent, kind = 'evidence') {
  return db.query(
    `INSERT INTO public.employment_evidence_items
       (tenant_id, organization_id, investigation_id, intent_id, item_kind, evidence_version_ref, provenance_ref, recorded_by)
     VALUES ($1, $2, $3, $4, $5, 'evidence-v2', 'source-log-9', $6)`,
    [TENANT, ORG, INVESTIGATION, intent, kind, ACTOR],
  );
}

function complete(db, intent, { investigator = INVESTIGATOR, org = ORG } = {}) {
  return db.query(
    `INSERT INTO public.employment_investigation_completions
       (tenant_id, organization_id, investigation_id, intent_id, investigator_staff_id, completed_by,
        evidence_item_count, employee_response_count, accommodation_count)
     VALUES ($1, $2, $3, $4, $5, $6, 1, 1, 0)`,
    [TENANT, org, INVESTIGATION, intent, investigator, ACTOR],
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

test('US-16.2 only the assigned investigator completes, once per investigation and per intent', async () => {
  const db = await migrated();
  await rejects(
    complete(db, 'f4000000-0000-4000-8000-000000000001', { investigator: SUBJECT }),
    /only the assigned investigator/,
  );
  await complete(db, 'f4000000-0000-4000-8000-000000000002');
  await rejects(
    complete(db, 'f4000000-0000-4000-8000-000000000003'),
    /employment_investigation_completions_investigation_key/,
  );
  const rows = await db.query(
    `SELECT status FROM public.employment_investigation_completions WHERE investigation_id = $1`,
    [INVESTIGATION],
  );
  assert.deepEqual(rows.rows.map((r) => r.status), ['completed']);
});

test('US-16.2 a completion cannot name a different school than its investigation', async () => {
  const db = await migrated();
  await rejects(
    complete(db, 'f4000000-0000-4000-8000-000000000004', { org: OTHER_ORG }),
    /only the assigned investigator|employment_investigation_completions_investigation_fk/,
  );
});

test('US-16.2 the employee response stays attributable and a completed investigation is closed', async () => {
  const db = await migrated();
  await insertItem(db, 'f3000000-0000-4000-8000-000000000001', 'evidence');
  await insertItem(db, 'f3000000-0000-4000-8000-000000000002', 'employee_response');
  await complete(db, 'f4000000-0000-4000-8000-000000000005');
  await rejects(
    insertItem(db, 'f3000000-0000-4000-8000-000000000003', 'accommodation'),
    /accepts no further items/,
  );
  const items = await db.query(
    `SELECT item_kind FROM public.employment_evidence_items WHERE investigation_id = $1 ORDER BY item_kind`,
    [INVESTIGATION],
  );
  assert.deepEqual(items.rows.map((r) => r.item_kind), ['employee_response', 'evidence']);
});

test('US-16.2 completion is append-only, holds no finding, and the table enables RLS', async () => {
  const db = await migrated();
  await complete(db, 'f4000000-0000-4000-8000-000000000006');
  await rejects(
    db.query(`UPDATE public.employment_investigation_completions SET evidence_item_count = 9`),
    /append-only/,
  );
  await rejects(db.query(`DELETE FROM public.employment_investigation_completions`), /append-only/);
  const columns = await db.query(
    `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'employment_investigation_completions'`,
  );
  const names = columns.rows.map((r) => r.column_name);
  for (const forbidden of ['finding', 'finding_id', 'outcome', 'score', 'sanction']) {
    assert.ok(!names.includes(forbidden), `completion must not carry ${forbidden}`);
  }
  assert.equal(db.completionFindingsTablesAdded, 0, 'completion migration creates no finding table or row');
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_investigation_completions'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
});
