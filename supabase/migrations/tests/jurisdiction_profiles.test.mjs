// Run: node --test supabase/migrations/tests/jurisdiction_profiles.test.mjs
// Applies the real jurisdiction_profiles migration to in-process Postgres (PGlite)
// and proves FR-010 at the database boundary: a profile stores matrix REFERENCES
// with no numeric default, a blank reference is refused, a matrix version is
// recorded once per tenant, rows are append-only, and client roles are denied.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const ROLES = `
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE TABLE public.tenants (id uuid PRIMARY KEY);
`;

const TENANT = '11111111-1111-4111-8111-111111111111';

async function migrationSql() {
  const files = (await readdir(migrationsDir))
    .filter((f) => /^\d{14}_jurisdiction_profiles\.sql$/.test(f))
    .sort();
  assert.equal(files.length, 1, 'exactly one jurisdiction_profiles migration');
  return readFile(join(migrationsDir, files[0]), 'utf8');
}

const opened = [];

async function freshDb() {
  const db = new PGlite();
  opened.push(db);
  await db.exec(ROLES);
  await db.exec(await migrationSql());
  await db.query('INSERT INTO public.tenants (id) VALUES ($1)', [TENANT]);
  return db;
}

async function insertProfile(db, overrides = {}) {
  const row = {
    country_code: 'KE',
    matrix_version: 'MATRIX-DRAFT-1',
    rights_deadline_policy_ref: 'REF-DEADLINE-1',
    retention_policy_ref: 'REF-RETENTION-1',
    lawful_basis_policy_ref: 'REF-BASIS-1',
    ...overrides,
  };
  return db.query(
    `INSERT INTO public.jurisdiction_profiles
       (tenant_id, country_code, matrix_version, rights_deadline_policy_ref,
        retention_policy_ref, lawful_basis_policy_ref)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      TENANT,
      row.country_code,
      row.matrix_version,
      row.rights_deadline_policy_ref,
      row.retention_policy_ref,
      row.lawful_basis_policy_ref,
    ],
  );
}

after(async () => {
  for (const db of opened) await db.close();
});

test('FR-010: the table stores matrix references only, with no numeric deadline or retention column', async () => {
  const db = await freshDb();
  const { rows } = await db.query(
    `SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'jurisdiction_profiles'`,
  );
  const names = rows.map((r) => r.column_name);
  for (const ref of ['rights_deadline_policy_ref', 'retention_policy_ref', 'lawful_basis_policy_ref']) {
    assert.ok(names.includes(ref), `${ref} is a reference column`);
  }
  const numeric = rows.filter((r) => /int|numeric|interval/.test(r.data_type)).map((r) => r.column_name);
  assert.deepEqual(numeric, [], 'no integer, numeric or interval column can hold a day count');
});

test('FR-010: a blank matrix or policy reference is refused, so no profile has an implicit default', async () => {
  const db = await freshDb();
  await assert.rejects(insertProfile(db, { rights_deadline_policy_ref: '   ' }), /check constraint/);
  await assert.rejects(insertProfile(db, { retention_policy_ref: '' }), /check constraint/);
  await assert.rejects(insertProfile(db, { matrix_version: ' ' }), /check constraint/);
});

test('FR-010: a country code must be two upper-case letters, not a free-form jurisdiction string', async () => {
  const db = await freshDb();
  await assert.rejects(insertProfile(db, { country_code: 'ke' }), /check constraint/);
  await assert.rejects(insertProfile(db, { country_code: 'K1' }), /check constraint/);
});

test('FR-010: one matrix version is recorded once per tenant', async () => {
  const db = await freshDb();
  await insertProfile(db);
  await assert.rejects(insertProfile(db), /jurisdiction_profiles_matrix_key/);
});

test('FR-010: a profile is append-only; an update or delete is refused', async () => {
  const db = await freshDb();
  await insertProfile(db);
  await assert.rejects(
    db.query("UPDATE public.jurisdiction_profiles SET retention_policy_ref = 'X'"),
    /append-only/,
  );
  await assert.rejects(db.query('DELETE FROM public.jurisdiction_profiles'), /append-only/);
});

test('FR-010: row-level security is enabled and client roles are denied by grants', async () => {
  const db = await freshDb();
  const { rows } = await db.query(
    "SELECT relrowsecurity FROM pg_class WHERE oid = 'public.jurisdiction_profiles'::regclass",
  );
  assert.equal(rows[0].relrowsecurity, true);
  const grants = await db.query(
    `SELECT grantee FROM information_schema.role_table_grants
      WHERE table_name = 'jurisdiction_profiles' AND grantee IN ('anon', 'authenticated')`,
  );
  assert.deepEqual(grants.rows, []);
});
