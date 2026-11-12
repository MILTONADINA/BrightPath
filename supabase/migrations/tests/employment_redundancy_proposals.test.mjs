// Run: node --test supabase/migrations/tests/employment_redundancy_proposals.test.mjs
// Applies the real migrations to PGlite and proves the FR-012/FR-022 database guarantees:
// the redundancy selection policy kind is admitted and dismissal is not, a proposal is
// bound to a policy version of its own tenant, every gate reference is required,
// proposals are append-only, and RLS is on.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
const POLICY = 'd0000000-0000-4000-8000-000000000001';
const ACTOR = '90000000-0000-4000-8000-000000000001';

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
  for (const name of [
    '20261110084246_employment_protected_transitions.sql',
    '20261110114643_employment_redundancy_proposals.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  return db;
}

function insertPolicy(db, kind, id = POLICY) {
  return db.query(
    `INSERT INTO public.employment_policy_versions
       (id, tenant_id, organization_id, jurisdiction, policy_kind, version_no, rules, effective_from, created_by)
     VALUES ($1, $2, $3, 'ZA', $4, 1, '{"published": true}'::jsonb, '2026-01-01', $5)`,
    [id, TENANT, ORG, kind, ACTOR],
  );
}

function insertProposal(db, intent, overrides = {}) {
  const row = {
    consultation_ref: 'consult-1',
    evidence_version_ref: 'evidence-v1',
    employee_response_ref: 'response-1',
    reasons_ref: 'reasons-1',
    appeal_window_ref: 'appeal-1',
    policy: POLICY,
    ...overrides,
  };
  return db.query(
    `INSERT INTO public.employment_redundancy_proposals
       (tenant_id, organization_id, staff_id, intent_id, policy_version_id, consultation_ref,
        evidence_version_ref, employee_response_ref, reasons_ref, appeal_window_ref, proposed_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [TENANT, ORG, STAFF, intent, row.policy, row.consultation_ref, row.evidence_version_ref,
      row.employee_response_ref, row.reasons_ref, row.appeal_window_ref, ACTOR],
  );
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

test('FR-022 the redundancy selection policy kind is admitted and a dismissal kind is not', async () => {
  const db = await migrated();
  await insertPolicy(db, 'redundancy_selection');
  await rejects(insertPolicy(db, 'dismissal', 'd0000000-0000-4000-8000-000000000002'), /policy_kind_check/);
});

test('FR-012 a proposal is bound to a policy version of its own tenant', async () => {
  const db = await migrated();
  await rejects(
    insertProposal(db, 'f4000000-0000-4000-8000-000000000001'),
    /employment_redundancy_proposals_policy_fk/,
  );
  await insertPolicy(db, 'redundancy_selection');
  await insertProposal(db, 'f4000000-0000-4000-8000-000000000002');
});

test('FR-012 every gate reference is required and bounded', async () => {
  const db = await migrated();
  await insertPolicy(db, 'redundancy_selection');
  await rejects(
    insertProposal(db, 'f4000000-0000-4000-8000-000000000003', { consultation_ref: '   ' }),
    /consultation_ref_check/,
  );
  await rejects(
    insertProposal(db, 'f4000000-0000-4000-8000-000000000004', { appeal_window_ref: '' }),
    /appeal_window_ref_check/,
  );
});

test('FR-012 proposals are append-only, one per intent, and the table enables RLS', async () => {
  const db = await migrated();
  await insertPolicy(db, 'redundancy_selection');
  await insertProposal(db, 'f4000000-0000-4000-8000-000000000005');
  await rejects(
    insertProposal(db, 'f4000000-0000-4000-8000-000000000005', { reasons_ref: 'other' }),
    /employment_redundancy_proposals_intent_key/,
  );
  await rejects(db.query(`UPDATE public.employment_redundancy_proposals SET reasons_ref = 'x'`), /append-only/);
  await rejects(db.query(`DELETE FROM public.employment_redundancy_proposals`), /append-only/);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_redundancy_proposals'`,
  );
  assert.deepEqual(rls.rows.map((r) => r.relrowsecurity), [true]);
});
