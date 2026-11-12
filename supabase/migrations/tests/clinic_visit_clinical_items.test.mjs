// Run: node --test supabase/migrations/tests/clinic_visit_clinical_items.test.mjs
// US-07.1 / FR-001: applies the real migration to in-process Postgres (PGlite)
// over legacy clinic_visits rows and checks the split: every legacy clinical
// value is copied to an item (no loss), the legacy columns are cleared, the
// legacy columns cannot be written again, items are tenant and school scoped
// with a composite foreign key, and RLS is on.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261110124115_clinic_visit_clinical_items.sql',
);

const TENANT = '10000000-0000-4000-8000-000000000001';
const TENANT_B = '10000000-0000-4000-8000-000000000002';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SCHOOL_B = '20000000-0000-4000-8000-000000000002';
const VISIT_FULL = '30000000-0000-4000-8000-000000000001';
const VISIT_NONE = '30000000-0000-4000-8000-000000000002';
const VISIT_EMPTY = '30000000-0000-4000-8000-000000000003';

// Minimal shape of the tables the migration depends on (tenants,
// organizations and clinic_visits as of 20261110121205).
const baseSchema = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY);
  CREATE TABLE public.clinic_visits (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    student_id uuid NOT NULL,
    complaint text NOT NULL,
    diagnosis text,
    treatment text,
    prescription text,
    deleted_at timestamptz
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${TENANT_B}');
  INSERT INTO public.organizations (id) VALUES ('${SCHOOL}'), ('${SCHOOL_B}');
  INSERT INTO public.clinic_visits (id, tenant_id, organization_id, student_id, complaint, diagnosis, treatment, prescription)
  VALUES
    ('${VISIT_FULL}', '${TENANT}', '${SCHOOL}', gen_random_uuid(), 'Headache', 'migraine', 'rest', 'paracetamol 500mg'),
    ('${VISIT_NONE}', '${TENANT}', '${SCHOOL}', gen_random_uuid(), 'Cough', NULL, NULL, NULL),
    ('${VISIT_EMPTY}', '${TENANT}', '${SCHOOL}', gen_random_uuid(), 'Cut', '', NULL, NULL);
`;

async function migrated() {
  const db = new PGlite();
  await db.exec(baseSchema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  return db;
}

test('copies every non-null legacy clinical value into an item, including empty text', async () => {
  const db = await migrated();
  const rows = await db.query(
    `SELECT visit_id, kind, content FROM public.clinic_visit_items ORDER BY visit_id, kind`,
  );
  assert.deepEqual(rows.rows, [
    { visit_id: VISIT_FULL, kind: 'diagnosis', content: 'migraine' },
    { visit_id: VISIT_FULL, kind: 'prescription', content: 'paracetamol 500mg' },
    { visit_id: VISIT_FULL, kind: 'treatment', content: 'rest' },
    { visit_id: VISIT_EMPTY, kind: 'diagnosis', content: '' },
  ]);
  await db.close();
});

test('clears the legacy columns and refuses to write them again', async () => {
  const db = await migrated();
  const left = await db.query(
    `SELECT count(*)::int AS n FROM public.clinic_visits
      WHERE diagnosis IS NOT NULL OR treatment IS NOT NULL OR prescription IS NOT NULL`,
  );
  assert.equal(left.rows[0].n, 0);
  await assert.rejects(
    db.query(
      `UPDATE public.clinic_visits SET diagnosis = 'x' WHERE id = '${VISIT_NONE}'`,
    ),
    /clinic_visits_clinical_columns_moved/,
  );
  await db.close();
});

test('an item cannot reference a visit of another school or tenant', async () => {
  const db = await migrated();
  await assert.rejects(
    db.query(
      `INSERT INTO public.clinic_visit_items (tenant_id, organization_id, visit_id, kind, content)
       VALUES ('${TENANT}', '${SCHOOL_B}', '${VISIT_NONE}', 'treatment', 'rest')`,
    ),
    /clinic_visit_items_visit_scope_fk/,
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.clinic_visit_items (tenant_id, organization_id, visit_id, kind, content)
       VALUES ('${TENANT_B}', '${SCHOOL}', '${VISIT_NONE}', 'treatment', 'rest')`,
    ),
    /clinic_visit_items_visit_scope_fk/,
  );
  await db.close();
});

test('one item per kind per visit, and only the three clinical kinds', async () => {
  const db = await migrated();
  await assert.rejects(
    db.query(
      `INSERT INTO public.clinic_visit_items (tenant_id, organization_id, visit_id, kind, content)
       VALUES ('${TENANT}', '${SCHOOL}', '${VISIT_FULL}', 'diagnosis', 'again')`,
    ),
    /clinic_visit_items_visit_kind_key/,
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.clinic_visit_items (tenant_id, organization_id, visit_id, kind, content)
       VALUES ('${TENANT}', '${SCHOOL}', '${VISIT_NONE}', 'notes', 'x')`,
    ),
    /clinic_visit_items_kind_check/,
  );
  await db.close();
});

test('RLS is enabled and client roles are denied direct access', async () => {
  const db = await migrated();
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.clinic_visit_items'::regclass`,
  );
  assert.deepEqual(rls.rows, [{ relrowsecurity: true }]);
  const policy = await db.query(
    `SELECT polname FROM pg_policy WHERE polrelid = 'public.clinic_visit_items'::regclass`,
  );
  assert.deepEqual(policy.rows, [{ polname: 'clinic_visit_items_deny_direct' }]);
  await db.close();
});
