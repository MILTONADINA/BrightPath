// Run: node --test supabase/migrations/tests/analytics_collection_policy_withdrawal.test.mjs
// Applies the real feature-63 collection policy migration to in-process Postgres
// (PGlite). Proves FR-004 at the database: versions are append-only, one intent
// maps to one version, a version number is unique per school and collection, RLS
// is on with deny-direct access, and NO_DATA values can be stored without zero.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATION = '20261110121316_analytics_collection_policy_withdrawal.sql';
const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const openDbs = [];

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.students (id uuid PRIMARY KEY);
  CREATE TABLE public.participation_indicator_values (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    value numeric NOT NULL CHECK (value >= 0));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
`;

async function freshDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  await db.exec(await readFile(join(here, '..', MIGRATION), 'utf8'));
  return db;
}

after(async () => {
  for (const db of openDbs) await db.close();
});

function insertVersion(db, { versionNo, state, intent }) {
  return db.query(
    `INSERT INTO public.analytics_collection_policy_versions
       (tenant_id, organization_id, collection_code, version_no, state, policy_ref, intent_id, created_by)
     VALUES ($1, $2, 'participation.indicators', $3, $4, 'policy-ref', $5, $6)`,
    [TENANT, ORG, versionNo, state, intent, ACTOR],
  );
}

test('FR-004 collection policy versions are append-only (no update or delete)', async () => {
  const db = await freshDb();
  const intent = '50000000-0000-4000-8000-000000000001';
  await insertVersion(db, { versionNo: 1, state: 'ACTIVE', intent });
  await assert.rejects(
    db.query(`UPDATE public.analytics_collection_policy_versions SET state = 'WITHDRAWN'`),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.analytics_collection_policy_versions`),
    /append-only/,
  );
});

test('FR-004 one intent maps to one version and a version number is unique per school', async () => {
  const db = await freshDb();
  const intent = '50000000-0000-4000-8000-000000000002';
  await insertVersion(db, { versionNo: 1, state: 'ACTIVE', intent });
  await assert.rejects(
    insertVersion(db, { versionNo: 2, state: 'WITHDRAWN', intent }),
    /intent_key|duplicate key/,
  );
  await assert.rejects(
    insertVersion(db, {
      versionNo: 1,
      state: 'WITHDRAWN',
      intent: '50000000-0000-4000-8000-000000000003',
    }),
    /version_key|duplicate key/,
  );
});

test('FR-004 RLS is on for the policy table with deny-direct access for client roles', async () => {
  const db = await freshDb();
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.analytics_collection_policy_versions'::regclass`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  const policies = await db.query(
    `SELECT policyname FROM pg_policies WHERE tablename = 'analytics_collection_policy_versions'`,
  );
  assert.deepEqual(
    policies.rows.map((row) => row.policyname),
    ['analytics_collection_policy_versions_deny_direct'],
  );
});

test('FR-004 a NO_DATA indicator value is stored as NULL and never as zero', async () => {
  const db = await freshDb();
  await db.query(
    `INSERT INTO public.participation_indicator_values (tenant_id, organization_id, value)
     VALUES ($1, $2, NULL)`,
    [TENANT, ORG],
  );
  const row = await db.query(`SELECT value FROM public.participation_indicator_values`);
  assert.equal(row.rows[0].value, null);
});
