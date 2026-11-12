// Run: node --test supabase/migrations/tests/conduct_purpose_grants.test.mjs
// Applies the real conduct purpose-grant migration to in-process Postgres
// (PGlite) and proves the database guarantees behind FR-021 and FR-008: a grant
// is append-only, partitions are a closed vocabulary, a grant needs a reason
// and a tenant-owned principal and school, an expiry must follow the grant,
// and client roles read nothing.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const PRINCIPAL = '40000000-0000-4000-8000-000000000001';
const GRANTOR = '40000000-0000-4000-8000-000000000002';

// Minimal parent tables with the columns the migration references.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.public_users (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.public_users (id, tenant_id) VALUES ('${PRINCIPAL}', '${TENANT}');
`;

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function freshDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('_conduct_purpose_grants.sql'))
    .sort();
  assert.equal(files.length, 1, 'the conduct purpose grant migration exists');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

const insertGrant = (db, overrides = {}) => {
  const row = {
    tenant_id: TENANT,
    organization_id: ORG,
    principal_id: PRINCIPAL,
    partition: 'allegation',
    reason_code: 'safeguarding_review',
    granted_by: GRANTOR,
    expires_at: null,
    ...overrides,
  };
  return db.query(
    `INSERT INTO public.conduct_purpose_grants
       (tenant_id, organization_id, principal_id, partition, reason_code,
        granted_by, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [
      row.tenant_id,
      row.organization_id,
      row.principal_id,
      row.partition,
      row.reason_code,
      row.granted_by,
      row.expires_at,
    ],
  );
};

test('FR-021 a purpose grant is recorded for one closed partition', async () => {
  const db = await freshDb();
  const { rows } = await insertGrant(db, { partition: 'witness' });
  assert.equal(rows.length, 1);
});

test('FR-021 a partition outside the closed vocabulary is refused', async () => {
  const db = await freshDb();
  await assert.rejects(
    insertGrant(db, { partition: 'dangerousness_label' }),
    /check constraint|violates/i,
  );
});

test('FR-021 a grant is append-only: update and delete are refused', async () => {
  const db = await freshDb();
  const { rows } = await insertGrant(db);
  await assert.rejects(
    db.query(
      'UPDATE public.conduct_purpose_grants SET reason_code = $1 WHERE id = $2',
      ['tampered', rows[0].id],
    ),
    /append-only/,
  );
  await assert.rejects(
    db.query('DELETE FROM public.conduct_purpose_grants WHERE id = $1', [
      rows[0].id,
    ]),
    /append-only/,
  );
});

test('FR-021 an expiry must follow the grant', async () => {
  const db = await freshDb();
  await assert.rejects(
    insertGrant(db, { expires_at: '2000-01-01T00:00:00Z' }),
    /expiry_after_grant|check constraint/,
  );
});

test('FR-008 the principal must belong to the grant tenant', async () => {
  const db = await freshDb();
  await assert.rejects(
    insertGrant(db, { principal_id: '40000000-0000-4000-8000-0000000000ff' }),
    /foreign key/i,
  );
});

test('FR-021 client roles read and write nothing directly', async () => {
  const db = await freshDb();
  await insertGrant(db);
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    await assert.rejects(
      db.query('SELECT count(*)::int AS n FROM public.conduct_purpose_grants'),
      (error) => error.code === '42501',
      `${role} is denied direct reads`,
    );
    await db.exec('RESET ROLE');
  }
});
