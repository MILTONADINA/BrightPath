// Run: node --test supabase/migrations/tests/asset_ownership_transaction.test.mjs
// Applies the real ownership migration to in-process Postgres (PGlite) and
// proves the database guarantees behind BP-BLUEPRINT-0753-001 (FR-008): the
// legal owner is backfilled from the owning leaf, the approver must differ from
// the requester, a request names two distinct owners, and ownership records are
// append-only.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = '70000000-0000-4000-8000-000000000001';
const SCHOOL_B = '70000000-0000-4000-8000-000000000002';
const ASSET = '80000000-0000-4000-8000-000000000001';
const REQUESTER = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.assets (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id)
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${SCHOOL_A}', '${TENANT}'), ('${SCHOOL_B}', '${TENANT}');
  INSERT INTO public.assets (id, tenant_id, organization_id) VALUES ('${ASSET}', '${TENANT}', '${SCHOOL_A}');
`;

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function migratedDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('_asset_ownership_transaction.sql'))
    .sort();
  assert.equal(files.length, 1, 'exactly one ownership migration');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

async function insertRequest(db, { to = SCHOOL_B, from = SCHOOL_A, intent = '90000000-0000-4000-8000-000000000001' } = {}) {
  const { rows } = await db.query(
    `INSERT INTO public.asset_ownership_requests
       (tenant_id, asset_id, intent_id, intent_digest, from_organization_id, to_organization_id, requested_by)
     VALUES ($1, $2, $3, 'digest', $4, $5, $6)
     RETURNING id`,
    [TENANT, ASSET, intent, from, to, REQUESTER],
  );
  return rows[0].id;
}

test('the legal owner is backfilled from the owning leaf', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT legal_owner_organization_id FROM public.assets WHERE id = $1`,
    [ASSET],
  );
  assert.equal(rows[0].legal_owner_organization_id, SCHOOL_A);
});

test('an ownership request must name two distinct owners', async () => {
  const db = await migratedDb();
  await assert.rejects(
    insertRequest(db, { to: SCHOOL_A }),
    /asset_ownership_requests_distinct_owners_check/,
  );
});

test('the approver of an ownership transaction must differ from its requester', async () => {
  const db = await migratedDb();
  const request = await insertRequest(db);
  await assert.rejects(
    db.query(
      `INSERT INTO public.asset_ownership_transactions
         (tenant_id, request_id, asset_id, intent_id, from_organization_id,
          to_organization_id, requested_by, approved_by)
       VALUES ($1, $2, $3, 'a0000000-0000-4000-8000-000000000001', $4, $5, $6, $6)`,
      [TENANT, request, ASSET, SCHOOL_A, SCHOOL_B, REQUESTER],
    ),
    /asset_ownership_transactions_independent_approver_check/,
  );
});

test('one approved transaction per request', async () => {
  const db = await migratedDb();
  const request = await insertRequest(db);
  const insert = (intent) =>
    db.query(
      `INSERT INTO public.asset_ownership_transactions
         (tenant_id, request_id, asset_id, intent_id, from_organization_id,
          to_organization_id, requested_by, approved_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [TENANT, request, ASSET, intent, SCHOOL_A, SCHOOL_B, REQUESTER, APPROVER],
    );
  await insert('b0000000-0000-4000-8000-000000000001');
  await assert.rejects(
    insert('b0000000-0000-4000-8000-000000000002'),
    /asset_ownership_transactions_request_key/,
  );
});

test('ownership records are append-only: UPDATE and DELETE are refused', async () => {
  const db = await migratedDb();
  const request = await insertRequest(db);
  await assert.rejects(
    db.query(`UPDATE public.asset_ownership_requests SET to_organization_id = $1`, [SCHOOL_A]),
    /APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.asset_ownership_requests WHERE id = $1`, [request]),
    /APPEND_ONLY/,
  );
});
