// Run: node --test supabase/migrations/tests/fee_policy_versions.test.mjs
// Applies the real fee-policy migration to in-process Postgres (PGlite) and
// proves the database-level guarantees behind BP-FEE-POLICY-DRAFT-001 and
// BP-FEE-POLICY-PUBLISH-001: published versions are immutable, a published
// version is complete, one published version per policy revision, and an
// invoice may reference only a version of its own tenant.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const YEAR = '20000000-0000-4000-8000-000000000001';
const OTHER_YEAR = '20000000-0000-4000-8000-000000000002';
const GRADE = '30000000-0000-4000-8000-000000000001';
const OTHER_GRADE = '30000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const OTHER_ORG = '70000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';
const POLICY = '50000000-0000-4000-8000-000000000001';
const OTHER_POLICY = '50000000-0000-4000-8000-000000000002';

// Minimal parent tables with the columns the migration references. service_role
// gets Supabase's default table grants (ALL), so the REVOKE in the migration is
// what must remove TRUNCATE.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.academic_years (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.grade_levels (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.fee_structures (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.finance_fee_items (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    item_key uuid NOT NULL);
  CREATE TABLE public.invoices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    invoice_number text NOT NULL);
  CREATE TABLE public.invoice_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    description text NOT NULL);
  -- The batch item's refusal CHECK exactly as 20261110124523 declares it.
  CREATE TABLE public.finance_obligation_batch_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    refusal_reason varchar(40) NULL CHECK (
      refusal_reason IS NULL OR refusal_reason IN (
        'missing_currency', 'duplicate_payer_linkage', 'no_payer_linkage',
        'stale_enrollment', 'student_out_of_scope', 'existing_obligation')));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}'), ('${OTHER_ORG}', '${OTHER_TENANT}');
  INSERT INTO public.academic_years (id, tenant_id) VALUES ('${YEAR}', '${TENANT}'), ('${OTHER_YEAR}', '${OTHER_TENANT}');
  INSERT INTO public.grade_levels (id, tenant_id) VALUES ('${GRADE}', '${TENANT}'), ('${OTHER_GRADE}', '${OTHER_TENANT}');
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

async function feePolicyMigrations() {
  const names = (await readdir(migrationsDir))
    .filter((name) => /^\d{14}_fee_policy.*\.sql$/.test(name))
    .sort();
  return Promise.all(names.map((name) => readFile(join(migrationsDir, name), 'utf8')));
}

async function freshDb() {
  const db = new PGlite();
  await db.exec(baseSchema);
  for (const sql of await feePolicyMigrations()) {
    await db.exec(sql);
  }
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
    publishedValues({
      tenant_id: OTHER_TENANT,
      policy_id: OTHER_POLICY,
      academic_year_id: OTHER_YEAR,
      cohort_grade_level_id: OTHER_GRADE,
    }),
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

test('published versions survive TRUNCATE, including by service_role (BP-FEE-POLICY-PUBLISH-001 retained record)', async () => {
  const db = await freshDb();
  await insertVersion(db, publishedValues());
  const { rows: [privileges] } = await db.query(
    `SELECT has_table_privilege('service_role', 'public.fee_policy_versions', 'TRUNCATE') AS service,
            has_table_privilege('anon', 'public.fee_policy_versions', 'TRUNCATE') AS anon,
            has_table_privilege('authenticated', 'public.fee_policy_versions', 'TRUNCATE') AS authenticated`,
  );
  assert.deepEqual(privileges, { service: false, anon: false, authenticated: false });

  // Truncating both tables satisfies the invoices foreign key, so only the guard can refuse it.
  await db.exec('SET ROLE service_role');
  await expectReject(
    db.query('TRUNCATE public.fee_policy_versions, public.invoices'),
    /permission denied|retained record/,
  );
  await db.exec('RESET ROLE');
  await expectReject(
    db.query('TRUNCATE public.fee_policy_versions, public.invoices'),
    /fee_policy_versions is a retained record \(TRUNCATE\)/,
  );
  const { rows: [count] } = await db.query(
    `SELECT count(*)::int AS n FROM public.fee_policy_versions WHERE status = 'published'`,
  );
  assert.equal(count.n, 1);
  await db.close();
});

test('an invoice may reference only a published fee policy version, never a draft', async () => {
  const db = await freshDb();
  const { rows: [draft] } = await insertVersion(db, draftValues());
  await expectReject(
    db.query(
      `INSERT INTO public.invoices (tenant_id, invoice_number, fee_policy_version_id) VALUES ($1, 'INV-D', $2)`,
      [TENANT, draft.id],
    ),
    /only a published fee policy version/,
  );
  await db.query(`INSERT INTO public.invoices (tenant_id, invoice_number) VALUES ($1, 'INV-N')`, [TENANT]);
  await expectReject(
    db.query(
      `UPDATE public.invoices SET fee_policy_version_id = $1 WHERE invoice_number = 'INV-N'`,
      [draft.id],
    ),
    /only a published fee policy version/,
  );
  await db.close();
});

test('updated_at moves on every draft edit', async () => {
  const db = await freshDb();
  await insertVersion(db, draftValues({ updated_at: '2020-01-01T00:00:00Z' }));
  await db.query(
    `UPDATE public.fee_policy_versions SET name = 'Term 1 (revised)', revision = 2
      WHERE policy_id = $1 AND status = 'draft'`,
    [POLICY],
  );
  const { rows: [row] } = await db.query(
    `SELECT updated_at > '2020-01-01T00:00:00Z'::timestamptz AS moved
       FROM public.fee_policy_versions WHERE policy_id = $1 AND status = 'draft'`,
    [POLICY],
  );
  assert.equal(row.moved, true);
  await db.close();
});

test('a draft cannot reference another tenant academic year, grade level or organization (BP-FEE-POLICY-DRAFT-001 tenant integrity)', async () => {
  const db = await freshDb();
  // Control: the same tenant's own references are accepted.
  await insertVersion(db, draftValues({ organization_id: ORG }));
  await db.query(`DELETE FROM public.fee_policy_versions WHERE policy_id = $1`, [POLICY]);
  await expectReject(
    insertVersion(db, draftValues({ academic_year_id: OTHER_YEAR })),
    /fee_policy_versions_academic_year_tenant_fk/,
  );
  await expectReject(
    insertVersion(db, draftValues({ cohort_grade_level_id: OTHER_GRADE })),
    /fee_policy_versions_grade_level_tenant_fk/,
  );
  await expectReject(
    insertVersion(db, draftValues({ organization_id: OTHER_ORG })),
    /fee_policy_versions_organization_tenant_fk/,
  );
  await db.close();
});

test('an authenticated invoice writer cannot reference a draft version (RLS must not hide the published check)', async () => {
  const db = await freshDb();
  const { rows: [draft] } = await insertVersion(db, draftValues());
  await db.exec('GRANT INSERT, SELECT ON public.invoices TO authenticated');
  await db.exec('SET ROLE authenticated');
  await expectReject(
    db.query(
      `INSERT INTO public.invoices (tenant_id, invoice_number, fee_policy_version_id) VALUES ($1, 'INV-A', $2)`,
      [TENANT, draft.id],
    ),
    /only a published fee policy version/,
  );
  await db.exec('RESET ROLE');
  await db.close();
});

test('client roles hold no table privileges on fee_policy_versions; the guard pins search_path', async () => {
  const db = await freshDb();
  const { rows: [privileges] } = await db.query(
    `SELECT has_table_privilege('anon', 'public.fee_policy_versions', 'SELECT') OR has_table_privilege('anon', 'public.fee_policy_versions', 'INSERT') OR has_table_privilege('anon', 'public.fee_policy_versions', 'UPDATE') OR has_table_privilege('anon', 'public.fee_policy_versions', 'DELETE') AS anon,
            has_table_privilege('authenticated', 'public.fee_policy_versions', 'SELECT') OR has_table_privilege('authenticated', 'public.fee_policy_versions', 'INSERT') OR has_table_privilege('authenticated', 'public.fee_policy_versions', 'UPDATE') OR has_table_privilege('authenticated', 'public.fee_policy_versions', 'DELETE') AS authenticated`,
  );
  assert.deepEqual(privileges, { anon: false, authenticated: false });
  const { rows: [fn] } = await db.query(
    `SELECT proconfig FROM pg_proc WHERE proname = 'fee_policy_versions_guard'`,
  );
  assert.ok(fn.proconfig.some((setting) => setting.startsWith('search_path=')));
  await db.close();
});

test('the invoice fee-policy index is plain, replaced by 20261108122000 (Prisma cannot express a partial index)', async () => {
  const db = await freshDb();
  const { rows: [index] } = await db.query(
    `SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'invoices' AND indexname = 'idx_invoices_fee_policy_version'`,
  );
  assert.ok(index, 'idx_invoices_fee_policy_version must exist');
  assert.doesNotMatch(index.indexdef, /\sWHERE\s/);
  assert.match(index.indexdef, /\(fee_policy_version_id\)$/);
  await db.close();
});

const ITEM = '80000000-0000-4000-8000-000000000001';
const itemsOnly = (overrides = {}) =>
  publishedValues({
    fee_structure_ids: [],
    fee_item_ids: [ITEM],
    lines: [{ fee_item_id: ITEM, name: 'Tuition', amount: '5000.00' }],
    ...overrides,
  });

test('a published version may be made of fee items only, structures only, or both (BP-FEE-POLICY-PUBLISH-001, FR-015.a)', async () => {
  const db = await freshDb();
  await insertVersion(db, itemsOnly());
  await insertVersion(db, publishedValues({ revision: 2, version_no: 2 }));
  await insertVersion(db, publishedValues({ revision: 3, version_no: 3, fee_item_ids: [ITEM] }));
  await expectReject(
    insertVersion(db, itemsOnly({ revision: 4, version_no: 4, fee_item_ids: [] })),
    /fee_policy_published_complete/,
  );
  const { rows } = await db.query(
    `SELECT revision, cardinality(fee_item_ids) AS items FROM public.fee_policy_versions ORDER BY revision`,
  );
  assert.deepEqual(rows, [
    { revision: 1, items: 1 },
    { revision: 2, items: 0 },
    { revision: 3, items: 1 },
  ]);
  await db.close();
});

test('the item column is additive: an existing version and an existing invoice line keep their values (FR-015.a)', async () => {
  const db = new PGlite();
  await db.exec(baseSchema);
  const migrations = await feePolicyMigrations();
  const added = migrations.pop();
  for (const sql of migrations) await db.exec(sql);
  await insertVersion(db, publishedValues());
  await db.query(
    `INSERT INTO public.invoice_items (tenant_id, description) VALUES ($1, 'Tuition')`,
    [TENANT],
  );
  await db.exec(added);
  const { rows: [version] } = await db.query(
    `SELECT fee_item_ids, cardinality(fee_structure_ids) AS structures FROM public.fee_policy_versions`,
  );
  assert.deepEqual(version, { fee_item_ids: [], structures: 1 });
  const { rows: [line] } = await db.query(
    `SELECT description, source_fee_item_id FROM public.invoice_items`,
  );
  assert.deepEqual(line, { description: 'Tuition', source_fee_item_id: null });
  await db.close();
});

test('a charge may be refused for having no applicable fee, and for no unlisted reason (BP-INVOICE-ISSUE-001, FR-019.a)', async () => {
  const db = await freshDb();
  const refuse = (reason) =>
    db.query(
      `INSERT INTO public.finance_obligation_batch_items (refusal_reason) VALUES ($1)`,
      [reason],
    );
  await refuse('no_applicable_fee');
  await refuse('stale_enrollment');
  await expectReject(refuse('anything_else'), /refusal_reason_check/);
  const { rows } = await db.query(
    `SELECT DISTINCT already_billed_lines FROM public.finance_obligation_batch_items`,
  );
  assert.deepEqual(rows, [{ already_billed_lines: [] }]);
  await db.close();
});
