// Run: node --test supabase/migrations/tests/maintenance_completion_acceptance.test.mjs
// Applies the real maintenance-completion migration to in-process Postgres
// (PGlite) and proves the database guarantees behind BP-BLUEPRINT-0752-001
// (FR-006): a work order cannot reach completed without an inspected completion
// for its current version, a performer cannot accept their own work, and
// completion rows are append-only.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const REQUEST = '60000000-0000-4000-8000-000000000001';
const PERFORMER = '40000000-0000-4000-8000-000000000001';
const INSPECTOR = '40000000-0000-4000-8000-000000000002';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.maintenance_requests (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    status text NOT NULL DEFAULT 'pending',
    completed_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.maintenance_requests (id, tenant_id, status)
    VALUES ('${REQUEST}', '${TENANT}', 'in_progress');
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
    .filter((f) => f.endsWith('_maintenance_completion_acceptance.sql'))
    .sort();
  assert.equal(files.length, 1, 'exactly one maintenance-completion migration');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

async function insertCompletion(db, overrides = {}) {
  const row = {
    version: 1,
    performer: PERFORMER,
    accepter: INSPECTOR,
    ...overrides,
  };
  await db.query(
    `INSERT INTO public.maintenance_completions
       (tenant_id, maintenance_request_id, intent_id, intent_digest,
        work_order_version, performer_ref, performed_at, cost_amount,
        cost_currency, finance_ref, inspection_ref, next_due_rule,
        accepted_by, created_by)
     VALUES ($1, $2, gen_random_uuid(), 'digest', $3, $4, now(), 125.50,
        'ZAR', 'FIN-1', 'INSP-1', 'annual', $5, $5)`,
    [TENANT, REQUEST, row.version, row.performer, row.accepter],
  );
}

test('a work order cannot be completed without an inspected completion', async () => {
  const db = await migratedDb();
  await assert.rejects(
    db.query(
      `UPDATE public.maintenance_requests SET status = 'completed' WHERE id = $1`,
      [REQUEST],
    ),
    /MAINTENANCE\.ACCEPTANCE\.MISSING/,
  );
  const { rows } = await db.query(
    `SELECT status FROM public.maintenance_requests WHERE id = $1`,
    [REQUEST],
  );
  assert.equal(rows[0].status, 'in_progress');
});

test('completion for the current version allows the completed transition', async () => {
  const db = await migratedDb();
  await insertCompletion(db);
  await db.query(
    `UPDATE public.maintenance_requests SET status = 'completed' WHERE id = $1`,
    [REQUEST],
  );
  const { rows } = await db.query(
    `SELECT status FROM public.maintenance_requests WHERE id = $1`,
    [REQUEST],
  );
  assert.equal(rows[0].status, 'completed');
});

test('a completion for an older work-order version does not complete a later version', async () => {
  const db = await migratedDb();
  await insertCompletion(db, { version: 1 });
  await db.query(
    `UPDATE public.maintenance_requests SET work_order_version = 2 WHERE id = $1`,
    [REQUEST],
  );
  await assert.rejects(
    db.query(
      `UPDATE public.maintenance_requests SET status = 'completed' WHERE id = $1`,
      [REQUEST],
    ),
    /MAINTENANCE\.ACCEPTANCE\.MISSING/,
  );
});

test('a performer cannot accept their own work (independent acceptance)', async () => {
  const db = await migratedDb();
  await assert.rejects(
    insertCompletion(db, { accepter: PERFORMER }),
    /maintenance_completions_independent_acceptance_check/,
  );
});

test('completion rows are append-only: UPDATE and DELETE are refused', async () => {
  const db = await migratedDb();
  await insertCompletion(db);
  await assert.rejects(
    db.query(`UPDATE public.maintenance_completions SET finance_ref = 'X'`),
    /APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.maintenance_completions`),
    /APPEND_ONLY/,
  );
});

test('a second completion with the same tenant intent is refused', async () => {
  const db = await migratedDb();
  await db.query(
    `INSERT INTO public.maintenance_completions
       (tenant_id, maintenance_request_id, intent_id, intent_digest,
        work_order_version, performer_ref, performed_at, cost_amount,
        cost_currency, finance_ref, inspection_ref, next_due_rule,
        accepted_by, created_by)
     VALUES ($1, $2, 'aaaaaaaa-0000-4000-8000-000000000001', 'd', 1, $3,
        now(), 1, 'ZAR', 'F', 'I', 'annual', $4, $4)`,
    [TENANT, REQUEST, PERFORMER, INSPECTOR],
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.maintenance_completions
         (tenant_id, maintenance_request_id, intent_id, intent_digest,
          work_order_version, performer_ref, performed_at, cost_amount,
          cost_currency, finance_ref, inspection_ref, next_due_rule,
          accepted_by, created_by)
       VALUES ($1, $2, 'aaaaaaaa-0000-4000-8000-000000000001', 'd', 1, $3,
          now(), 1, 'ZAR', 'F', 'I', 'annual', $4, $4)`,
      [TENANT, REQUEST, PERFORMER, INSPECTOR],
    ),
    /maintenance_completions_tenant_intent_key/,
  );
});
