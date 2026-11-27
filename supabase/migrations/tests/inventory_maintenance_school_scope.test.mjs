// Run: node --test supabase/migrations/tests/inventory_maintenance_school_scope.test.mjs
// Applies the real FR-014 migration to in-process Postgres (PGlite): a
// work-order gains a school, inventory_items.organization_id becomes NOT NULL
// with a backfill only where the school is unambiguous, and the migration stops
// with a counted, actionable error rather than guessing.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const T1 = '10000000-0000-4000-8000-000000000001';
const T2 = '10000000-0000-4000-8000-000000000002';
const SCHOOL_T1 = '20000000-0000-4000-8000-000000000001';
const SCHOOL_A = '20000000-0000-4000-8000-000000000002';
const SCHOOL_B = '20000000-0000-4000-8000-000000000003';
const GROUP_T2 = '20000000-0000-4000-8000-000000000004';
const REPORTER = '30000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    parent_organization_id uuid,
    is_active boolean DEFAULT true
  );
  CREATE TABLE public.profiles (
    id uuid PRIMARY KEY,
    tenant_id uuid,
    organization_id uuid,
    school_id uuid
  );
  CREATE TABLE public.maintenance_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    reported_by uuid
  );
  CREATE TABLE public.inventory_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid REFERENCES public.organizations(id)
  );
  INSERT INTO public.tenants (id) VALUES ('${T1}'), ('${T2}');
  INSERT INTO public.organizations (id, tenant_id, parent_organization_id) VALUES
    ('${SCHOOL_T1}', '${T1}', NULL),
    ('${GROUP_T2}', '${T2}', NULL),
    ('${SCHOOL_A}', '${T2}', '${GROUP_T2}'),
    ('${SCHOOL_B}', '${T2}', '${GROUP_T2}');
`;

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function migrationSql() {
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('_inventory_maintenance_school_scope.sql'))
    .sort();
  assert.equal(files.length, 1, 'exactly one school-scope migration');
  return readFile(join(migrationsDir, files[0]), 'utf8');
}

async function freshDb(extra = '') {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema + extra);
  return db;
}

test('FR-014: a single-school tenant backfills inventory and work orders and NOT NULL holds', async () => {
  const db = await freshDb(`
    INSERT INTO public.inventory_items (tenant_id) VALUES ('${T1}');
    INSERT INTO public.maintenance_requests (tenant_id) VALUES ('${T1}');
  `);
  await db.exec(await migrationSql());
  const inv = await db.query('SELECT organization_id FROM public.inventory_items');
  assert.equal(inv.rows[0].organization_id, SCHOOL_T1);
  const maint = await db.query('SELECT organization_id FROM public.maintenance_requests');
  assert.equal(maint.rows[0].organization_id, SCHOOL_T1);
  await assert.rejects(
    db.query(`INSERT INTO public.inventory_items (tenant_id) VALUES ('${T1}')`),
    /null value in column "organization_id"/,
  );
});

test('FR-014: a work order is backfilled from its reporter school in a multi-school tenant', async () => {
  const db = await freshDb(`
    INSERT INTO public.profiles (id, tenant_id, organization_id) VALUES ('${REPORTER}', '${T2}', '${SCHOOL_B}');
    INSERT INTO public.maintenance_requests (tenant_id, reported_by) VALUES ('${T2}', '${REPORTER}');
    INSERT INTO public.maintenance_requests (tenant_id) VALUES ('${T2}');
  `);
  await db.exec(await migrationSql());
  const rows = await db.query(
    'SELECT organization_id, reported_by FROM public.maintenance_requests ORDER BY reported_by NULLS LAST',
  );
  assert.equal(rows.rows[0].organization_id, SCHOOL_B);
  assert.equal(
    rows.rows[1].organization_id,
    null,
    'an ambiguous work order stays unscoped, never guessed',
  );
});

test('FR-014: unscoped inventory in a multi-school tenant stops the migration with a count and the remediation', async () => {
  const db = await freshDb(`
    INSERT INTO public.inventory_items (tenant_id) VALUES ('${T2}'), ('${T2}');
    INSERT INTO public.inventory_items (tenant_id, organization_id) VALUES ('${T2}', '${SCHOOL_A}');
  `);
  await assert.rejects(
    db.exec(await migrationSql()),
    (err) =>
      /ASSET\.INVENTORY\.SCHOOL_UNKNOWN: 2 inventory_items rows/.test(err.message) &&
      /UPDATE public\.inventory_items SET organization_id/.test(err.message),
  );
});
