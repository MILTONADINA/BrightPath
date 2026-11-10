// Run: node --test supabase/migrations/tests/library_fine_obligations.test.mjs
// FR-009 (BP-LIBRARY-FINE-ASSESS-001): applies the real migrations to in-process
// Postgres (PGlite) and checks that the obligation table holds integer minor
// units in one currency, one obligation per fine, is append-only, and that the
// backfill binds every currency-bearing policy-assessed fine exactly once.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const names = await readdir(migrationsDir);
const obligationsFile = names.find((n) =>
  n.endsWith('_library_fine_obligations.sql'),
);
const appendOnlyFile = names.find((n) =>
  n.endsWith('_library_custody_append_only.sql'),
);

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const POLICY = '30000000-0000-4000-8000-000000000001';
const FINE_OK = '40000000-0000-4000-8000-000000000001';
const FINE_LOSS = '40000000-0000-4000-8000-000000000002';
const FINE_LEGACY = '40000000-0000-4000-8000-000000000003';
const FINE_NO_CURRENCY = '40000000-0000-4000-8000-000000000004';
const SOURCE = '50000000-0000-4000-8000-000000000001';
const ACTOR = '60000000-0000-4000-8000-000000000001';

// Columns from backend/prisma/schema.prisma (library_fines, policy versions) and
// the earlier library migrations; the append-only migration needs its three
// tables so its function exists for the obligation trigger.
const schema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE TABLE public.tenants (id UUID PRIMARY KEY);
  CREATE TABLE public.organizations (id UUID PRIMARY KEY);
  CREATE TABLE public.library_copies (id UUID PRIMARY KEY);
  CREATE TABLE public.library_borrowings (id UUID PRIMARY KEY);
  CREATE TABLE public.library_copy_custody (id UUID PRIMARY KEY);
  CREATE TABLE public.library_return_facts (id UUID PRIMARY KEY);
  CREATE TABLE public.library_intent_conflicts (id UUID PRIMARY KEY);
  CREATE TABLE public.library_fine_policy_versions (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    organization_id UUID NOT NULL
  );
  CREATE TABLE public.library_fines (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    policy_version_id UUID,
    source_kind VARCHAR(10),
    source_id UUID,
    currency CHAR(3)
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id) VALUES ('${SCHOOL}');
  INSERT INTO public.library_fine_policy_versions (id, tenant_id, organization_id)
    VALUES ('${POLICY}', '${TENANT}', '${SCHOOL}');
  INSERT INTO public.library_fines
    (id, tenant_id, amount, policy_version_id, source_kind, source_id, currency)
  VALUES
    ('${FINE_OK}', '${TENANT}', 25.50, '${POLICY}', 'loan', '${SOURCE}', 'KES'),
    ('${FINE_LOSS}', '${TENANT}', 0.01, '${POLICY}', 'loss', '${SOURCE}', 'UGX'),
    ('${FINE_LEGACY}', '${TENANT}', 50.00, NULL, NULL, NULL, NULL),
    ('${FINE_NO_CURRENCY}', '${TENANT}', 5.00, '${POLICY}', 'loan', '${SOURCE}', NULL);
`;

async function freshDb(t) {
  assert.ok(obligationsFile, 'the obligations migration must exist');
  assert.ok(appendOnlyFile, 'the append-only migration must exist');
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(schema);
  await db.exec(await readFile(join(migrationsDir, appendOnlyFile), 'utf8'));
  await db.exec(await readFile(join(migrationsDir, obligationsFile), 'utf8'));
  return db;
}

test('FR-009: the backfill binds each policy-assessed fine that has a currency to one exact minor-unit obligation', async (t) => {
  const db = await freshDb(t);
  const rows = await db.query(
    `SELECT fine_id, source_kind, amount_minor::text AS amount_minor, currency,
            organization_id, policy_version_id
       FROM public.library_fine_obligations ORDER BY fine_id`,
  );
  assert.deepEqual(
    rows.rows.map((r) => [r.fine_id, r.amount_minor, r.currency]),
    [
      [FINE_OK, '2550', 'KES'],
      [FINE_LOSS, '1', 'UGX'],
    ],
  );
  assert.equal(rows.rows[0].organization_id, SCHOOL);
  assert.equal(rows.rows[0].policy_version_id, POLICY);
});

test('FR-009: a legacy fine and a fine with no currency are not bound or guessed', async (t) => {
  const db = await freshDb(t);
  const rows = await db.query(
    `SELECT count(*)::int AS n FROM public.library_fine_obligations
      WHERE fine_id IN ('${FINE_LEGACY}', '${FINE_NO_CURRENCY}')`,
  );
  assert.equal(rows.rows[0].n, 0);
});

test('FR-009: re-applying the migration creates no second obligation', async (t) => {
  const db = await freshDb(t);
  await db.exec(await readFile(join(migrationsDir, obligationsFile), 'utf8'));
  const rows = await db.query(
    'SELECT count(*)::int AS n FROM public.library_fine_obligations',
  );
  assert.equal(rows.rows[0].n, 2);
});

test('FR-009: one obligation per fine, a positive amount and an upper-case currency are enforced', async (t) => {
  const db = await freshDb(t);
  const insert = (fine, minor, currency) =>
    db.exec(`INSERT INTO public.library_fine_obligations
      (tenant_id, organization_id, fine_id, source_kind, source_id, amount_minor, currency, policy_version_id)
      VALUES ('${TENANT}', '${SCHOOL}', '${fine}', 'loan', '${SOURCE}', ${minor}, '${currency}', '${POLICY}')`);
  await assert.rejects(() => insert(FINE_OK, 100, 'KES'), /library_fine_obligations_fine_key/);
  await assert.rejects(() => insert(FINE_LEGACY, 0, 'KES'), /check/i);
  await assert.rejects(() => insert(FINE_LEGACY, 100, 'kes'), /check/i);
  await insert(FINE_LEGACY, 5000, 'KES');
});

test('FR-009: an obligation fact is append-only', async (t) => {
  const db = await freshDb(t);
  await assert.rejects(
    () => db.exec('UPDATE public.library_fine_obligations SET amount_minor = 1'),
    /library_fine_obligations is append-only/,
  );
  await assert.rejects(
    () => db.exec('DELETE FROM public.library_fine_obligations'),
    /library_fine_obligations is append-only/,
  );
});

test('FR-009: obligations follow their tenant through the foreign-key cascade', async (t) => {
  const db = await freshDb(t);
  await db.exec(`DELETE FROM public.tenants WHERE id = '${TENANT}'`);
  const rows = await db.query(
    'SELECT count(*)::int AS n FROM public.library_fine_obligations',
  );
  assert.equal(rows.rows[0].n, 0);
});
