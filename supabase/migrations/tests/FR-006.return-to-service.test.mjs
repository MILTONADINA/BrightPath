// Run: node --test supabase/migrations/tests/FR-006.return-to-service.test.mjs
//
// FR-006 / US-59.3 (BP-BLUEPRINT-0752-001, feature 59): applies the real
// maintenance migrations to in-process Postgres (PGlite) and proves:
//   1. an asset cannot move from out of service back to an in-service status
//      while an open work order for it has no completion for its current
//      version (trigger), and can once the accepted completion exists;
//   2. a work order binds an asset only in its own tenant and school leaf
//      (composite FK), and must name its school when it names an asset;
//   3. existing completions are backfilled with their work order's school, and
//      organization_id is NOT NULL afterwards;
//   4. a completion must carry its work order's school and exact asset;
//   5. a correction supersedes only a completion of the same work order, once;
//   6. RLS stays enabled on both tables.
// Written for the batch run; not executed by the builder.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = '20000000-0000-4000-8000-000000000001';
const SCHOOL_B = '20000000-0000-4000-8000-000000000002';
const ASSET = '30000000-0000-4000-8000-000000000001';
const ASSET_B = '30000000-0000-4000-8000-000000000002';
const REQUEST = '60000000-0000-4000-8000-000000000001';
const LEGACY_REQUEST = '60000000-0000-4000-8000-000000000002';
const PERFORMER = '40000000-0000-4000-8000-000000000001';
const INSPECTOR = '40000000-0000-4000-8000-000000000002';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY,
    tenant_id uuid REFERENCES public.tenants(id)
  );
  CREATE TABLE public.assets (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    status varchar(50) DEFAULT 'in_use'
  );
  CREATE TABLE public.maintenance_requests (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid REFERENCES public.organizations(id),
    status text NOT NULL DEFAULT 'pending',
    completed_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id)
    VALUES ('${SCHOOL_A}', '${TENANT}'), ('${SCHOOL_B}', '${TENANT}');
  INSERT INTO public.assets (id, tenant_id, organization_id, status)
    VALUES ('${ASSET}', '${TENANT}', '${SCHOOL_A}', 'under_repair'),
           ('${ASSET_B}', '${TENANT}', '${SCHOOL_B}', 'in_use');
  INSERT INTO public.maintenance_requests (id, tenant_id, organization_id, status)
    VALUES ('${LEGACY_REQUEST}', '${TENANT}', '${SCHOOL_A}', 'in_progress');
`;

async function migration(suffix) {
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith(suffix))
    .sort();
  assert.equal(files.length, 1, `exactly one migration ending ${suffix}`);
  return readFile(join(migrationsDir, files[0]), 'utf8');
}

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

let seq = 0;
const uuid = () =>
  `50000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

/** Applies the completion migration, records one legacy completion, then the binding migration. */
async function migratedDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  await db.exec(await migration('_maintenance_completion_acceptance.sql'));
  await db.query(
    `INSERT INTO public.maintenance_completions
       (tenant_id, maintenance_request_id, intent_id, intent_digest,
        work_order_version, performer_ref, performed_at, cost_amount,
        cost_currency, finance_ref, inspection_ref, next_due_rule,
        accepted_by, created_by)
     VALUES ($1, $2, $3, 'd', 1, $4, now(), 10, 'ZAR', 'F', 'I', 'annual', $5, $5)`,
    [TENANT, LEGACY_REQUEST, uuid(), PERFORMER, INSPECTOR],
  );
  await db.exec(await migration('_59_maintenance_asset_binding.sql'));
  await db.query(
    `INSERT INTO public.maintenance_requests
       (id, tenant_id, organization_id, asset_id, status)
     VALUES ($1, $2, $3, $4, 'in_progress')`,
    [REQUEST, TENANT, SCHOOL_A, ASSET],
  );
  return db;
}

async function complete(db, overrides = {}) {
  const row = {
    request: REQUEST,
    org: SCHOOL_A,
    asset: ASSET,
    version: 1,
    supersedes: null,
    ...overrides,
  };
  const res = await db.query(
    `INSERT INTO public.maintenance_completions
       (tenant_id, organization_id, maintenance_request_id, asset_id, intent_id,
        intent_digest, work_order_version, performer_ref, performed_at,
        performed_local_date, performed_local_time, performed_timezone,
        findings_detail, cost_amount, cost_currency, finance_ref,
        inspection_ref, next_due_rule, accepted_by, supersedes_completion_id,
        created_by)
     VALUES ($1, $2, $3, $4, $5, 'd', $6, $7, now(), '2026-11-10', '11:30:00',
             'Africa/Nairobi', '{"parts":[],"meter_readings":[]}', 10, 'ZAR',
             'F', 'I', 'annual', $8, $9, $8)
     RETURNING id`,
    [
      TENANT,
      row.org,
      row.request,
      row.asset,
      uuid(),
      row.version,
      PERFORMER,
      INSPECTOR,
      row.supersedes,
    ],
  );
  return res.rows[0].id;
}

test('an asset with an open, unaccepted work order cannot return to service', async () => {
  const db = await migratedDb();
  for (const status of ['available', 'assigned', 'in_use', 'in_storage']) {
    await assert.rejects(
      db.query(`UPDATE public.assets SET status = $1 WHERE id = $2`, [
        status,
        ASSET,
      ]),
      /MAINTENANCE\.RETURN_TO_SERVICE\.ACCEPTANCE_MISSING/,
    );
  }
  // Moving to another out-of-service status is not a return to service.
  await db.query(`UPDATE public.assets SET status = 'missing' WHERE id = $1`, [
    ASSET,
  ]);
  await db.query(
    `UPDATE public.assets SET status = 'under_repair' WHERE id = $1`,
    [ASSET],
  );
  await complete(db);
  await db.query(`UPDATE public.assets SET status = 'available' WHERE id = $1`, [
    ASSET,
  ]);
  const { rows } = await db.query(
    `SELECT status FROM public.assets WHERE id = $1`,
    [ASSET],
  );
  assert.equal(rows[0].status, 'available');
});

test('a work order binds an asset only in its own tenant and school leaf', async () => {
  const db = await migratedDb();
  await assert.rejects(
    db.query(
      `INSERT INTO public.maintenance_requests
         (id, tenant_id, organization_id, asset_id) VALUES ($1, $2, $3, $4)`,
      [uuid(), TENANT, SCHOOL_A, ASSET_B],
    ),
    /maintenance_requests_asset_scope_fkey|foreign key/,
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.maintenance_requests
         (id, tenant_id, organization_id, asset_id) VALUES ($1, $2, NULL, $3)`,
      [uuid(), TENANT, ASSET],
    ),
    /maintenance_requests_asset_needs_school_check|check constraint/,
  );
});

test('existing completions are backfilled with their school and organization_id is NOT NULL', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT organization_id FROM public.maintenance_completions
      WHERE maintenance_request_id = $1`,
    [LEGACY_REQUEST],
  );
  assert.equal(rows[0].organization_id, SCHOOL_A);
  const col = await db.query(
    `SELECT is_nullable FROM information_schema.columns
      WHERE table_name = 'maintenance_completions' AND column_name = 'organization_id'`,
  );
  assert.equal(col.rows[0].is_nullable, 'NO');
  // The append-only trigger is enabled again after the backfill.
  await assert.rejects(
    db.query(`DELETE FROM public.maintenance_completions`),
    /MAINTENANCE\.COMPLETION\.APPEND_ONLY/,
  );
});

test('a completion must carry its work order school and exact asset', async () => {
  const db = await migratedDb();
  await assert.rejects(complete(db, { asset: null }), /COMPLETION\.BINDING/);
  await assert.rejects(
    complete(db, { org: SCHOOL_B, asset: ASSET_B }),
    /COMPLETION\.BINDING|foreign key/,
  );
  await assert.rejects(
    complete(db, { org: null }),
    /null value|not-null|COMPLETION\.BINDING/,
  );
});

test('a correction supersedes only a completion of the same work order, once', async () => {
  const db = await migratedDb();
  const original = await complete(db);
  const correction = await complete(db, { supersedes: original });
  assert.ok(correction);
  await assert.rejects(
    complete(db, { supersedes: original }),
    /maintenance_completions_supersedes_key|duplicate key/,
  );
  const legacy = (
    await db.query(
      `SELECT id FROM public.maintenance_completions
        WHERE maintenance_request_id = $1`,
      [LEGACY_REQUEST],
    )
  ).rows[0].id;
  await assert.rejects(
    complete(db, { supersedes: legacy }),
    /COMPLETION\.BINDING/,
  );
  // The original is unchanged (append-only).
  await assert.rejects(
    db.query(
      `UPDATE public.maintenance_completions SET finance_ref = 'X' WHERE id = $1`,
      [original],
    ),
    /MAINTENANCE\.COMPLETION\.APPEND_ONLY/,
  );
});

test('RLS stays enabled on maintenance_requests and maintenance_completions', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class
      WHERE relname IN ('maintenance_requests', 'maintenance_completions')`,
  );
  assert.equal(rows.length, 2);
  for (const r of rows) assert.equal(r.relrowsecurity, true, r.relname);
});
