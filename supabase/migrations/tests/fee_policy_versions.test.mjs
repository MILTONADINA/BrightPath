// Run: node --test supabase/migrations/tests/fee_policy_versions.test.mjs
// Applies the real fee-policy migration to in-process Postgres (PGlite) and
// proves the database-level guarantees behind BP-FEE-POLICY-DRAFT-001 and
// BP-FEE-POLICY-PUBLISH-001: published versions are immutable, a published
// version is complete, one published version per policy revision, and an
// invoice may reference only a version of its own tenant.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(here, '..', '20261107120300_fee_policy_versions.sql');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const YEAR = '20000000-0000-4000-8000-000000000001';
const GRADE = '30000000-0000-4000-8000-000000000001';
const USER = '40000000-0000-4000-8000-000000000001';
const POLICY = '50000000-0000-4000-8000-000000000001';
const OTHER_POLICY = '50000000-0000-4000-8000-000000000002';

// Minimal parent tables with the columns the migration references.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.academic_years (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.grade_levels (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.invoices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    invoice_number text NOT NULL);
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.academic_years (id, tenant_id) VALUES ('${YEAR}', '${TENANT}');
  INSERT INTO public.grade_levels (id, tenant_id) VALUES ('${GRADE}', '${TENANT}');
`;

const draftValues = (overrides = {}) => ({
  tenant_id: TENANT,
  policy_id: POLICY,
  status: 'draft',
  revision: 1,
  version_no: null,
  academic_year_id: YEAR,
  name: 'Term 1',
  cohort_grade_level_id: GRADE,
  cohort_all_grades: false,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: [],
  lines: [],
  created_by: USER,
  updated_by: USER,
  published_by: null,
  published_at: null,
  ...overrides,
});

const publishedValues = (overrides = {}) =>
  draftValues({
    status: 'published',
    revision: 1,
    version_no: 1,
    fee_structure_ids: ['60000000-0000-4000-8000-000000000001'],
    lines: [{ fee_structure_id: '60000000-0000-4000-8000-000000000001', amount: '5000.00' }],
    published_by: USER,
    published_at: new Date().toISOString(),
    ...overrides,
  });

async function insertVersion(db, values) {
  const keys = Object.keys(values);
  const params = keys.map((key) => values[key]);
  const placeholders = keys.map((_, index) => `$${index + 1}`).join(', ');
  return db.query(
    `INSERT INTO public.fee_policy_versions (${keys.join(', ')}) VALUES (${placeholders}) RETURNING id`,
    params,
  );
}

async function expectReject(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

async function freshDb() {
  const db = new PGlite();
  await db.exec(baseSchema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  return db;
}

test('a draft is editable and never disturbs a published version (BP-FEE-POLICY-DRAFT-AC-001)', async () => {
  const db = await freshDb();
  await insertVersion(db, draftValues());
  await insertVersion(db, publishedValues());
  await db.query(
    `UPDATE public.fee_policy_versions SET currency = 'USD', revision = 2
      WHERE policy_id = $1 AND status = 'draft'`,
    [POLICY],
  );
  const { rows } = await db.query(
    `SELECT currency, revision FROM public.fee_policy_versions
      WHERE policy_id = $1 AND status = 'published'`,
    [POLICY],
  );
  assert.deepEqual(rows, [{ currency: 'KES', revision: 1 }]);
  await db.close();
});

test('a published version cannot be updated or deleted (PUBLISH-AC-001 immutability)', async () => {
  const db = await freshDb();
  await insertVersion(db, publishedValues());
  await expectReject(
    db.query(`UPDATE public.fee_policy_versions SET name = 'changed' WHERE status = 'published'`),
    /published fee policy versions are immutable/,
  );
  await expectReject(
    db.query(`DELETE FROM public.fee_policy_versions WHERE status = 'published'`),
    /published fee policy versions are immutable/,
  );
  await db.close();
});

test('a draft cannot be promoted in place to published; publishing inserts a new version', async () => {
  const db = await freshDb();
  await insertVersion(db, draftValues());
  await expectReject(
    db.query(
      `UPDATE public.fee_policy_versions SET status = 'published', version_no = 1,
         published_by = $1, published_at = now(), lines = '[{"x":1}]'::jsonb
        WHERE status = 'draft'`,
      [USER],
    ),
    /published fee policy versions are immutable/,
  );
  await db.close();
});

test('a published version must be complete: no missing currency, due rule, or fee lines', async () => {
  const db = await freshDb();
  await expectReject(
    insertVersion(db, publishedValues({ currency: null })),
    /fee_policy_published_complete/,
  );
  await expectReject(
    insertVersion(db, publishedValues({ lines: [] })),
    /fee_policy_published_complete/,
  );
  await expectReject(
    insertVersion(db, publishedValues({ due_rule: null, due_offset: null })),
    /fee_policy_published_complete/,
  );
  await db.close();
});

test('an ambiguous cohort (both a grade level and all-grades) is refused by the database', async () => {
  const db = await freshDb();
  await expectReject(
    insertVersion(db, draftValues({ cohort_all_grades: true })),
    /fee_policy_cohort_exclusive/,
  );
  await db.close();
});

test('a due offset must fit its unit (day of month is 1-31)', async () => {
  const db = await freshDb();
  await expectReject(
    insertVersion(db, draftValues({ due_rule: 'day_of_month', due_offset: 40 })),
    /fee_policy_due_rule_coherent/,
  );
  await db.close();
});

test('concurrent publication of one revision freezes exactly one version (PUBLISH-AC-001)', async () => {
  const db = await freshDb();
  await insertVersion(db, publishedValues({ revision: 3, version_no: 1 }));
  await expectReject(
    insertVersion(db, publishedValues({ revision: 3, version_no: 2 })),
    /uq_fee_policy_published_revision/,
  );
  await db.close();
});

test('a policy has at most one editable draft', async () => {
  const db = await freshDb();
  await insertVersion(db, draftValues());
  await expectReject(insertVersion(db, draftValues()), /uq_fee_policy_one_draft/);
  await db.close();
});

test('an invoice may reference only a fee policy version of its own tenant', async () => {
  const db = await freshDb();
  const { rows: [version] } = await insertVersion(db, publishedValues());
  const { rows: [otherVersion] } = await insertVersion(
    db,
    publishedValues({ tenant_id: OTHER_TENANT, policy_id: OTHER_POLICY }),
  );

  await db.query(
    `INSERT INTO public.invoices (tenant_id, invoice_number, fee_policy_version_id) VALUES ($1, 'INV-1', $2)`,
    [TENANT, version.id],
  );
  await expectReject(
    db.query(
      `INSERT INTO public.invoices (tenant_id, invoice_number, fee_policy_version_id) VALUES ($1, 'INV-2', $2)`,
      [TENANT, otherVersion.id],
    ),
    /invoices_fee_policy_version_tenant_fk/,
  );
  await db.close();
});

test('RLS is enabled and client roles are denied by an explicit policy', async () => {
  const db = await freshDb();
  const { rows: [table] } = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.fee_policy_versions'::regclass`,
  );
  assert.equal(table.relrowsecurity, true);
  const { rows } = await db.query(
    `SELECT policyname, roles FROM pg_policies WHERE tablename = 'fee_policy_versions'`,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].policyname, 'fee_policy_versions_deny_direct');
  await db.close();
});
