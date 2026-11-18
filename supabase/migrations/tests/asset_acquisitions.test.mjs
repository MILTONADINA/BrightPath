// Run: node --test supabase/migrations/tests/asset_acquisitions.test.mjs
// Applies the real acquisition/condition migration to in-process Postgres
// (PGlite) and proves the database guarantees behind BP-BLUEPRINT-0751-001
// (FR-004, FR-005): an acquisition per existing asset is backfilled without
// currency conversion, evidence is a file id (no URL column), condition and
// location are versioned with a compare-and-set key, and both record kinds are
// append-only with RLS on and no client grant.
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
const PRICED = '80000000-0000-4000-8000-000000000001';
const LEGACY = '80000000-0000-4000-8000-000000000002';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const INTENT = '90000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.assets (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    purchase_date date,
    purchase_price numeric(12, 2),
    purchase_currency char(3),
    supplier varchar(255),
    warranty_expiry date,
    condition varchar(50) DEFAULT 'good',
    location varchar(255)
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${SCHOOL_A}', '${TENANT}');
  INSERT INTO public.assets (id, tenant_id, organization_id, purchase_date, purchase_price, purchase_currency, supplier, warranty_expiry, condition, location)
    VALUES ('${PRICED}', '${TENANT}', '${SCHOOL_A}', '2025-01-15', 25000.50, 'KES', 'Acme', '2027-01-15', 'good', 'Lab 1');
  INSERT INTO public.assets (id, tenant_id, organization_id, purchase_price, purchase_currency, condition, location)
    VALUES ('${LEGACY}', '${TENANT}', '${SCHOOL_A}', 900.00, NULL, 'fair', NULL);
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
    .filter((f) => f.endsWith('_asset_acquisitions_condition_events.sql'))
    .sort();
  assert.equal(files.length, 1, 'exactly one acquisition/condition migration');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

async function appendChanged(db, { base = 1, version = base + 1, intent = INTENT } = {}) {
  return db.query(
    `INSERT INTO public.asset_condition_events
       (tenant_id, organization_id, asset_id, version_no, base_version, event_type,
        condition, location, intent_id, intent_digest, created_by)
     VALUES ($1, $2, $3, $4, $5, 'CHANGED', 'poor', 'Store', $6, 'digest', $7)`,
    [TENANT, SCHOOL_A, PRICED, version, base, intent, ACTOR],
  );
}

test('FR-004: the backfill writes one acquisition per existing asset with exact money', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT asset_id, purchase_amount::text AS amount, currency, supplier,
            acquired_on::text AS acquired_on, warranty_expiry::text AS warranty, source
       FROM public.asset_acquisitions ORDER BY asset_id`,
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].asset_id, PRICED);
  assert.equal(rows[0].amount, '25000.5000');
  assert.equal(rows[0].currency, 'KES');
  assert.equal(rows[0].supplier, 'Acme');
  assert.equal(rows[0].acquired_on, '2025-01-15');
  assert.equal(rows[0].warranty, '2027-01-15');
  assert.equal(rows[0].source, 'BACKFILL');
});

test('FR-004: a NULL legacy currency stays NULL (unknown), never a default or a conversion', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT purchase_amount::text AS amount, currency FROM public.asset_acquisitions WHERE asset_id = $1`,
    [LEGACY],
  );
  assert.equal(rows[0].amount, '900.0000');
  assert.equal(rows[0].currency, null);
});

test('FR-004: a new registration cannot record money without its currency', async () => {
  const db = await migratedDb();
  await assert.rejects(
    db.query(
      `INSERT INTO public.asset_acquisitions
         (tenant_id, organization_id, asset_id, purchase_amount, currency, source, created_by)
       VALUES ($1, $2, $3, 10, NULL, 'REGISTRATION', $4)`,
      [TENANT, SCHOOL_A, PRICED, ACTOR],
    ),
    /asset_acquisitions_money_has_currency_check/,
  );
});

test('FR-005: evidence is a private file id; the table has no URL column', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'asset_acquisitions'`,
  );
  const columns = new Map(rows.map((r) => [r.column_name, r.data_type]));
  assert.equal(columns.get('evidence_file_id'), 'uuid');
  for (const name of columns.keys()) {
    assert.doesNotMatch(name, /url|photo|link/i, `${name} must not be a public reference`);
  }
});

test('FR-004: the backfill writes the OPENING condition/location version 1 per asset', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT asset_id, version_no, base_version, event_type, condition, location
       FROM public.asset_condition_events ORDER BY asset_id`,
  );
  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows.map((r) => [r.asset_id, r.version_no, r.base_version, r.event_type, r.condition, r.location]),
    [
      [PRICED, 1, null, 'OPENING', 'good', 'Lab 1'],
      [LEGACY, 1, null, 'OPENING', 'fair', null],
    ],
  );
});

test('FR-004: a version is appended once per base; a second writer on the same base is refused', async () => {
  const db = await migratedDb();
  await appendChanged(db, { base: 1 });
  await assert.rejects(
    appendChanged(db, { base: 1, intent: '90000000-0000-4000-8000-000000000002' }),
    /asset_condition_events_asset_version_key/,
  );
});

test('FR-004: a version must be exactly one past its base version', async () => {
  const db = await migratedDb();
  await assert.rejects(
    appendChanged(db, { base: 1, version: 5 }),
    /asset_condition_events_version_chain_check/,
  );
});

test('FR-004: one intent appends one version', async () => {
  const db = await migratedDb();
  await appendChanged(db, { base: 1 });
  await assert.rejects(
    appendChanged(db, { base: 2 }),
    /asset_condition_events_tenant_intent_key/,
  );
});

test('FR-017 shape: acquisitions and condition versions are append-only', async () => {
  const db = await migratedDb();
  await assert.rejects(
    db.query(`UPDATE public.asset_acquisitions SET currency = 'USD'`),
    /APPEND_ONLY/,
  );
  await assert.rejects(db.query(`DELETE FROM public.asset_acquisitions`), /APPEND_ONLY/);
  await assert.rejects(
    db.query(`UPDATE public.asset_condition_events SET condition = 'excellent'`),
    /APPEND_ONLY/,
  );
  await assert.rejects(db.query(`DELETE FROM public.asset_condition_events`), /APPEND_ONLY/);
});

test('RLS is on and client roles hold no grant on either table', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class
      WHERE relname IN ('asset_acquisitions', 'asset_condition_events') ORDER BY relname`,
  );
  assert.deepEqual(
    rows.map((r) => [r.relname, r.relrowsecurity]),
    [
      ['asset_acquisitions', true],
      ['asset_condition_events', true],
    ],
  );
  const grants = await db.query(
    `SELECT grantee, table_name FROM information_schema.role_table_grants
      WHERE table_name IN ('asset_acquisitions', 'asset_condition_events')
        AND grantee IN ('anon', 'authenticated')`,
  );
  assert.equal(grants.rows.length, 0);
});

test('an asset with recorded history cannot be hard-deleted', async () => {
  const db = await migratedDb();
  await assert.rejects(
    db.query(`DELETE FROM public.assets WHERE id = $1`, [PRICED]),
    /foreign key/i,
  );
});
