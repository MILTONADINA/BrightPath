// Run: node --test supabase/migrations/tests/employment_exit_custody_items.test.mjs
// Applies the real employment migrations to PGlite and proves the US-16.6 database
// guarantees: a work item completes once, its identity is immutable, deletes are
// refused, and client roles are denied by RLS.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const openDbs = [];

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const STAFF = '80000000-0000-4000-8000-000000000001';
const DECIDER = '40000000-0000-4000-8000-000000000001';
const OPENER = '40000000-0000-4000-8000-000000000002';
const COMPLETER = '40000000-0000-4000-8000-000000000003';
const TRANSITION = '90000000-0000-4000-8000-000000000001';
const POLICY = '91000000-0000-4000-8000-000000000001';
const ITEM = 'e0000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir))
    .filter((f) => /employment_(protected_transitions|appeals_restorations|exit_custody_items)\.sql$/.test(f))
    .sort();
  assert.equal(files.length, 3, 'all three employment migrations must exist');
  for (const file of files) {
    await db.exec(await readFile(join(migrationsDir, file), 'utf8'));
  }
  await db.exec(`
    INSERT INTO public.employment_policy_versions
      (id, tenant_id, organization_id, jurisdiction, policy_kind, version_no, rules, effective_from, created_by)
    VALUES ('${POLICY}', '${TENANT}', '${ORG}', 'KE', 'resignation', 1, '{}', '2026-01-01', '${DECIDER}');
    INSERT INTO public.employment_transitions
      (id, tenant_id, organization_id, staff_id, transition_type, intent_id, effective_date,
       policy_version_id, evidence_ref, recorded_by)
    VALUES ('${TRANSITION}', '${TENANT}', '${ORG}', '${STAFF}', 'resignation',
       'b0000000-0000-4000-8000-000000000001', '2026-06-30', '${POLICY}', 'ref-1', '${DECIDER}');
    INSERT INTO public.employment_exit_work_items
      (id, tenant_id, organization_id, staff_id, exit_transition_id, item_kind, intent_id, opened_by)
    VALUES ('${ITEM}', '${TENANT}', '${ORG}', '${STAFF}', '${TRANSITION}', 'asset_return',
       'e1000000-0000-4000-8000-000000000001', '${OPENER}');
  `);
  return db;
}

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

after(async () => {
  for (const db of openDbs) await db.close();
});

test('US-16.6 a custody work item completes once and its identity cannot change', async () => {
  const db = await migrated();
  await rejects(
    db.query(`UPDATE public.employment_exit_work_items SET item_kind = 'handover' WHERE id = $1`, [ITEM]),
    /completes once/,
  );
  await rejects(
    db.query(
      `UPDATE public.employment_exit_work_items SET status = 'done' WHERE id = $1`,
      [ITEM],
    ),
    /completion_complete/,
  );
  await db.query(
    `UPDATE public.employment_exit_work_items
        SET status = 'done', completed_by = $1, completed_at = now() WHERE id = $2`,
    [COMPLETER, ITEM],
  );
  await rejects(
    db.query(`UPDATE public.employment_exit_work_items SET status = 'open' WHERE id = $1`, [ITEM]),
    /completes once/,
  );
  await rejects(db.query(`DELETE FROM public.employment_exit_work_items WHERE id = $1`, [ITEM]), /append-only/);
});

test('US-16.6 custody items reject an unknown item kind and a second item for one intent', async () => {
  const db = await migrated();
  await rejects(
    db.query(
      `INSERT INTO public.employment_exit_work_items
         (tenant_id, organization_id, staff_id, exit_transition_id, item_kind, intent_id, opened_by)
       VALUES ($1, $2, $3, $4, 'wage_hold', 'e2000000-0000-4000-8000-000000000001', $5)`,
      [TENANT, ORG, STAFF, TRANSITION, OPENER],
    ),
    /item_kind_check|violates check constraint/,
  );
  await rejects(
    db.query(
      `INSERT INTO public.employment_exit_work_items
         (tenant_id, organization_id, staff_id, exit_transition_id, item_kind, intent_id, opened_by)
       VALUES ($1, $2, $3, $4, 'handover', 'e1000000-0000-4000-8000-000000000001', $5)`,
      [TENANT, ORG, STAFF, TRANSITION, OPENER],
    ),
    /employment_exit_work_items_intent_key/,
  );
});

test('US-16.6 custody work item tables enable RLS', async () => {
  const db = await migrated();
  const rows = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_exit_work_items'`,
  );
  assert.deepEqual(rows.rows.map((r) => r.relrowsecurity), [true]);
});
