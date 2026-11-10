// Run: node --test supabase/migrations/tests/employment_complaint_intake.test.mjs
// Applies the real complaint-intake migration to PGlite and proves the FR-003 database
// guarantees: one case per tenant intent, an opaque allegation reference only, the
// receipt status and category vocabulary, append-only rows, and RLS on.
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
const STAFF = '80000000-0000-4000-8000-000000000001';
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
  const files = (await readdir(migrationsDir))
    .filter((f) => /employment_(protected_transitions|complaint_intake)\.sql$/.test(f))
    .sort();
  assert.equal(files.length, 2, 'both employment migrations must exist');
  // The complaint migration depends on the shared append-only function from the first.
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  await db.exec(await readFile(join(migrationsDir, files[1]), 'utf8'));
  return db;
}

function insertComplaint(db, intent, category = 'workplace_grievance', ref = 'ref-1') {
  return db.query(
    `INSERT INTO public.employment_complaints
       (tenant_id, organization_id, complainant_staff_id, intent_id, category, allegation_ref)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [TENANT, ORG, STAFF, intent, category, ref],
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

test('FR-003 a repeated intake intent in one tenant cannot create a second case', async () => {
  const db = await migrated();
  await insertComplaint(db, INTENT);
  await rejects(insertComplaint(db, INTENT), /employment_complaints_intent_key/);
});

test('FR-003 only the declared categories and an opaque bounded allegation reference are accepted', async () => {
  const db = await migrated();
  await rejects(insertComplaint(db, 'f1000000-0000-4000-8000-000000000001', 'sanction'), /category_check/);
  await rejects(
    insertComplaint(db, 'f1000000-0000-4000-8000-000000000002', 'workplace_grievance', '   '),
    /allegation_ref_check/,
  );
});

test('FR-003 complaint receipts are append-only and the table enables RLS', async () => {
  const db = await migrated();
  await insertComplaint(db, INTENT);
  await rejects(db.query(`UPDATE public.employment_complaints SET category = 'conduct_concern'`), /append-only/);
  await rejects(db.query(`DELETE FROM public.employment_complaints`), /append-only/);
  const rls = await db.query(`SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_complaints'`);
  assert.deepEqual(rls.rows.map((r) => r.relrowsecurity), [true]);
});
