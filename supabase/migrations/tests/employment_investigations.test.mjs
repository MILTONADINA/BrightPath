// Run: node --test supabase/migrations/tests/employment_investigations.test.mjs
// Applies the real migrations to PGlite and proves the FR-011 database guarantees: one
// investigation per complaint and per intent, an investigator who is not the subject,
// bounded provenance on every item, append-only rows and RLS on.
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
const SUBJECT = '80000000-0000-4000-8000-000000000002';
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
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}'), ('${SUBJECT}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  for (const name of [
    '20261110124003_employment_protected_transitions.sql',
    '20261110124030_employment_complaint_intake.sql',
    '20261110124047_employment_complaint_case_states.sql',
    '20261110124050_employment_investigations.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  await db.query(
    `INSERT INTO public.employment_complaints
       (id, tenant_id, organization_id, complainant_staff_id, intent_id, category, allegation_ref)
     VALUES ($1, $2, $3, $4, 'f1000000-0000-4000-8000-000000000001', 'workplace_grievance', 'ref-1')`,
    [COMPLAINT, TENANT, ORG, SUBJECT],
  );
  return db;
}

function insertInvestigation(db, intent, investigator = STAFF, subject = SUBJECT, id = INVESTIGATION) {
  return db.query(
    `INSERT INTO public.employment_investigations
       (id, tenant_id, organization_id, complaint_id, staff_id, investigator_staff_id, intent_id, opened_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, TENANT, ORG, COMPLAINT, subject, investigator, intent, ACTOR],
  );
}

function insertItem(db, intent, provenance = 'source-log-9', kind = 'evidence') {
  return db.query(
    `INSERT INTO public.employment_evidence_items
       (tenant_id, organization_id, investigation_id, intent_id, item_kind, evidence_version_ref, provenance_ref, recorded_by)
     VALUES ($1, $2, $3, $4, $5, 'evidence-v2', $6, $7)`,
    [TENANT, ORG, INVESTIGATION, intent, kind, provenance, ACTOR],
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

test('FR-011 one investigation per complaint, and the investigator cannot be the subject', async () => {
  const db = await migrated();
  await rejects(
    insertInvestigation(db, 'f2000000-0000-4000-8000-000000000001', STAFF, STAFF),
    /employment_investigations_conflict_check/,
  );
  await insertInvestigation(db, 'f2000000-0000-4000-8000-000000000002');
  await rejects(
    insertInvestigation(db, 'f2000000-0000-4000-8000-000000000003', STAFF, SUBJECT, 'c0000000-0000-4000-8000-000000000002'),
    /employment_investigations_complaint_key/,
  );
});

test('FR-011 evidence items require provenance and only the declared item kinds', async () => {
  const db = await migrated();
  await insertInvestigation(db, 'f2000000-0000-4000-8000-000000000004');
  await rejects(insertItem(db, 'f3000000-0000-4000-8000-000000000001', '   '), /provenance_ref_check/);
  await rejects(insertItem(db, 'f3000000-0000-4000-8000-000000000002', 'source-log-9', 'finding'), /item_kind_check/);
});

test('FR-011 investigations and evidence are append-only and both tables enable RLS', async () => {
  const db = await migrated();
  await insertInvestigation(db, 'f2000000-0000-4000-8000-000000000005');
  await insertItem(db, 'f3000000-0000-4000-8000-000000000003');
  await rejects(db.query(`UPDATE public.employment_evidence_items SET provenance_ref = 'x'`), /append-only/);
  await rejects(db.query(`DELETE FROM public.employment_investigations`), /append-only/);
  const rls = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('employment_investigations', 'employment_evidence_items') ORDER BY relname`,
  );
  assert.deepEqual(rls.rows.map((r) => r.relrowsecurity), [true, true]);
});
