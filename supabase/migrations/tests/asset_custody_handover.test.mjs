// Run: node --test supabase/migrations/tests/asset_custody_handover.test.mjs
// Applies the real custody-handover migration to in-process Postgres (PGlite)
// and proves the database guarantees behind BP-BLUEPRINT-0753-001 (FR-007):
// a handover names two distinct leaves, a custody version is unique per asset,
// and custody records are append-only.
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
const ACTOR = '40000000-0000-4000-8000-000000000001';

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
    .filter((f) => f.endsWith('_asset_custody_handover.sql'))
    .sort();
  assert.equal(files.length, 1, 'exactly one custody-handover migration');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

async function insertHandover(db, { source = SCHOOL_A, destination = SCHOOL_B, intent = '90000000-0000-4000-8000-000000000001' } = {}) {
  const { rows } = await db.query(
    `INSERT INTO public.asset_custody_handovers
       (tenant_id, asset_id, intent_id, intent_digest, base_custody_version,
        source_organization_id, destination_organization_id, created_by)
     VALUES ($1, $2, $3, 'digest', 1, $4, $5, $6)
     RETURNING id`,
    [TENANT, ASSET, intent, source, destination, ACTOR],
  );
  return rows[0].id;
}

test('a handover cannot name the same school leaf as source and destination', async () => {
  const db = await migratedDb();
  await assert.rejects(
    insertHandover(db, { destination: SCHOOL_A }),
    /asset_custody_handovers_distinct_leaves_check/,
  );
});

test('custody version is unique per asset; a second leg at the same version is refused', async () => {
  const db = await migratedDb();
  const handover = await insertHandover(db);
  await db.query(
    `INSERT INTO public.asset_custody_events
       (tenant_id, asset_id, version_no, event_type, handover_id, organization_id, created_by)
     VALUES ($1, $2, 2, 'RELEASED', $3, $4, $5)`,
    [TENANT, ASSET, handover, SCHOOL_A, ACTOR],
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.asset_custody_events
         (tenant_id, asset_id, version_no, event_type, handover_id, organization_id, created_by)
       VALUES ($1, $2, 2, 'RECEIVED', $3, $4, $5)`,
      [TENANT, ASSET, handover, SCHOOL_B, ACTOR],
    ),
    /asset_custody_events_asset_version_key/,
  );
});

test('custody records are append-only: UPDATE and DELETE are refused', async () => {
  const db = await migratedDb();
  const handover = await insertHandover(db);
  await assert.rejects(
    db.query(`UPDATE public.asset_custody_handovers SET reservation_ref = 'X'`),
    /APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.asset_custody_handovers WHERE id = $1`, [handover]),
    /APPEND_ONLY/,
  );
});

test('a repeated tenant intent is refused, so one intent produces one handover', async () => {
  const db = await migratedDb();
  await insertHandover(db);
  await assert.rejects(
    insertHandover(db),
    /asset_custody_handovers_tenant_intent_key/,
  );
});

test('custody_version defaults to 1 on existing assets and cannot be zero', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT custody_version FROM public.assets WHERE id = $1`,
    [ASSET],
  );
  assert.equal(rows[0].custody_version, 1);
  await assert.rejects(
    db.query(`UPDATE public.assets SET custody_version = 0 WHERE id = $1`, [ASSET]),
    /assets_custody_version_check/,
  );
});
