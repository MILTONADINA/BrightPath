// Run: node --test supabase/migrations/tests/employment_appeal_history.test.mjs
// Applies the real employment migrations to PGlite and proves the FR-002 database
// guarantees: versions are unique per appeal, the first version is the receipt,
// intents are unique per tenant, and history rows are append-only.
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
const REVIEWER = '40000000-0000-4000-8000-000000000003';
const TRANSITION = '90000000-0000-4000-8000-000000000001';
const POLICY = '91000000-0000-4000-8000-000000000001';
const APPEAL = 'a0000000-0000-4000-8000-000000000001';
const RECEIPT_INTENT = 'a1000000-0000-4000-8000-000000000001';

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
    .filter((f) => /employment_(protected_transitions|appeals_restorations|appeal_history)\.sql$/.test(f))
    .sort();
  assert.equal(files.length, 3, 'all three employment appeal migrations must exist');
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
       'b0000000-0000-4000-8000-000000000001', '2026-12-31', '${POLICY}', 'ref-1', '${DECIDER}');
    INSERT INTO public.employment_appeals
      (id, tenant_id, organization_id, staff_id, appealed_transition_id, intent_id, decided_by, opened_by)
    VALUES ('${APPEAL}', '${TENANT}', '${ORG}', '${STAFF}', '${TRANSITION}', '${RECEIPT_INTENT}', '${DECIDER}', '${OPENER}');
  `);
  return db;
}

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

function insertEvent(db, version, kind, intent, snapshot = '{}') {
  return db.query(
    `INSERT INTO public.employment_appeal_events
       (tenant_id, organization_id, appeal_id, version_no, event_kind, intent_id, actor_user_id, snapshot)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
    [TENANT, ORG, APPEAL, version, kind, intent, OPENER, snapshot],
  );
}

after(async () => {
  for (const db of openDbs) await db.close();
});

test('FR-002 the first history version is the receipt and versions are unique per appeal', async () => {
  const db = await migrated();
  await rejects(insertEvent(db, 1, 'resolved', 'a2000000-0000-4000-8000-000000000001'), /receipt_first/);
  await insertEvent(db, 1, 'received', RECEIPT_INTENT, '{"transition_type":"resignation"}');
  await rejects(insertEvent(db, 1, 'received', 'a2000000-0000-4000-8000-000000000002'), /version_key/);
  await insertEvent(db, 2, 'resolved', 'a2000000-0000-4000-8000-000000000003', '{"outcome":"upheld"}');
  await rejects(insertEvent(db, 3, 'received', 'a2000000-0000-4000-8000-000000000004'), /receipt_first/);
});

test('FR-002 one event per intent per tenant, and history rows are append-only', async () => {
  const db = await migrated();
  await insertEvent(db, 1, 'received', RECEIPT_INTENT);
  await insertEvent(db, 2, 'resolved', 'a2000000-0000-4000-8000-000000000005', '{"outcome":"dismissed"}');
  await rejects(insertEvent(db, 3, 'resolved', 'a2000000-0000-4000-8000-000000000005'), /intent_key/);
  await rejects(
    db.query(`UPDATE public.employment_appeal_events SET snapshot = '{}'::jsonb WHERE version_no = 2`),
    /append-only/,
  );
  await rejects(db.query(`DELETE FROM public.employment_appeal_events WHERE version_no = 1`), /append-only/);
});

test('FR-002 the appeal history table enables RLS', async () => {
  const db = await migrated();
  const rows = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_appeal_events'`,
  );
  assert.deepEqual(rows.rows.map((r) => r.relrowsecurity), [true]);
});
