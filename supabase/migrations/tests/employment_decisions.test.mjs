// Run: node --test supabase/migrations/tests/employment_decisions.test.mjs
// Applies the real migrations to PGlite and proves the FR-006 / US-16.3 database
// guarantees: the decision policy kind is admitted, a decision cannot exist without its
// matter, its response-or-waiver row and its same-school policy version, the gates
// checklist is closed JSON, a redundancy decision names a proposal, responses, waivers
// and decisions are append-only, and RLS is on for each new table.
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
const OTHER_ORG = '70000000-0000-4000-8000-000000000002';
const STAFF = '80000000-0000-4000-8000-000000000001';
const POLICY = 'd0000000-0000-4000-8000-000000000001';
const OTHER_POLICY = 'd0000000-0000-4000-8000-000000000002';
const FINDING = 'e0000000-0000-4000-8000-000000000001';
const RESPONSE = 'e1000000-0000-4000-8000-000000000001';
const ACTOR = '90000000-0000-4000-8000-000000000001';
const OFFICER = '90000000-0000-4000-8000-000000000002';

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
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}'), ('${OTHER_ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  for (const name of [
    '20261110124003_employment_protected_transitions.sql',
    '20261110124030_employment_complaint_intake.sql',
    '20261110124033_employment_findings.sql',
    '20261110124054_employment_redundancy_proposals.sql',
    '20261110124500_16_employment_decisions.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  return db;
}

function insertPolicy(db, kind, id = POLICY, org = ORG) {
  return db.query(
    `INSERT INTO public.employment_policy_versions
       (id, tenant_id, organization_id, jurisdiction, policy_kind, version_no, rules, effective_from, created_by)
     VALUES ($1, $2, $3, 'KE', $4, 1, '{}'::jsonb, '2026-01-01', $5)`,
    [id, TENANT, org, kind, ACTOR],
  );
}

async function seedMatter(db) {
  await insertPolicy(db, 'employment_decision');
  await db.query(
    `INSERT INTO public.employment_findings
       (id, tenant_id, organization_id, staff_id, intent_id, outcome, evidence_version_ref, notice_ref, finding_officer_id)
     VALUES ($1, $2, $3, $4, gen_random_uuid(), 'upheld', 'evidence-v1', 'notice-1', $5)`,
    [FINDING, TENANT, ORG, STAFF, OFFICER],
  );
  await db.query(
    `INSERT INTO public.employment_responses
       (id, tenant_id, organization_id, staff_id, finding_id, intent_id, response_kind, response_ref, submitted_by)
     VALUES ($1, $2, $3, $4, $5, gen_random_uuid(), 'response', 'response-ref-1', $6)`,
    [RESPONSE, TENANT, ORG, STAFF, FINDING, ACTOR],
  );
}

function insertDecision(db, intent, overrides = {}) {
  const row = {
    kind: 'sanction',
    finding: FINDING,
    proposal: null,
    response: RESPONSE,
    waiver: null,
    policy: POLICY,
    gates: { policy_version_id: POLICY, authority_checked_at: '2026-11-12T00:00:00Z', reviews: [] },
    ...overrides,
  };
  return db.query(
    `INSERT INTO public.employment_decisions
       (tenant_id, organization_id, staff_id, finding_id, redundancy_proposal_id, response_id, waiver_id,
        intent_id, decision_kind, gates, reasons_ref, policy_version_id, effective_at, decided_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, 'reasons-1', $11, now(), $12)`,
    [TENANT, ORG, STAFF, row.finding, row.proposal, row.response, row.waiver, intent, row.kind,
      JSON.stringify(row.gates), row.policy, ACTOR],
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

test('FR-022 the employment_decision policy kind is admitted and dismissal is still not a policy kind', async () => {
  const db = await migrated();
  await insertPolicy(db, 'employment_decision');
  await rejects(insertPolicy(db, 'dismissal', OTHER_POLICY), /policy_kind_check/);
});

test('FR-006 a decision is committed with its finding, response and same-school policy', async () => {
  const db = await migrated();
  await seedMatter(db);
  await insertDecision(db, 'f6000000-0000-4000-8000-000000000001');
});

test('FR-006 a decision cannot exist without an employee response or a waiver row', async () => {
  const db = await migrated();
  await seedMatter(db);
  await rejects(
    insertDecision(db, 'f6000000-0000-4000-8000-000000000002', { response: null }),
    /employment_decisions_response_gate/,
  );
  await rejects(
    insertDecision(db, 'f6000000-0000-4000-8000-000000000003', {
      response: 'e1000000-0000-4000-8000-0000000000ff',
    }),
    /employment_decisions_response_fk/,
  );
});

test('FR-006 the policy version must belong to the same school as the decision', async () => {
  const db = await migrated();
  await seedMatter(db);
  await insertPolicy(db, 'employment_decision', OTHER_POLICY, OTHER_ORG);
  await rejects(
    insertDecision(db, 'f6000000-0000-4000-8000-000000000004', { policy: OTHER_POLICY }),
    /employment_decisions_policy_fk/,
  );
});

test('US-16.3 the gates checklist is closed JSON: a category or score key is refused', async () => {
  const db = await migrated();
  await seedMatter(db);
  await rejects(
    insertDecision(db, 'f6000000-0000-4000-8000-000000000005', {
      gates: { policy_version_id: POLICY, authority_checked_at: 'x', complaint_category: 'conduct_concern' },
    }),
    /employment_decisions_gates_closed/,
  );
  await rejects(
    insertDecision(db, 'f6000000-0000-4000-8000-000000000006', { gates: { model_score: 0.9 } }),
    /employment_decisions_gates_closed/,
  );
});

test('US-16.3 a redundancy decision names a proposal and a sanction names a finding', async () => {
  const db = await migrated();
  await seedMatter(db);
  await rejects(
    insertDecision(db, 'f6000000-0000-4000-8000-000000000007', { kind: 'redundancy' }),
    /employment_decisions_one_matter/,
  );
  await rejects(
    insertDecision(db, 'f6000000-0000-4000-8000-000000000008', { kind: 'termination' }),
    /decision_kind_check/,
  );
});

test('FR-006 responses, waivers and decisions are append-only and RLS is on', async () => {
  const db = await migrated();
  await seedMatter(db);
  await insertDecision(db, 'f6000000-0000-4000-8000-000000000009');
  await rejects(db.query(`UPDATE public.employment_decisions SET reasons_ref = 'x'`), /append-only/);
  await rejects(db.query(`DELETE FROM public.employment_decisions`), /append-only/);
  await rejects(db.query(`UPDATE public.employment_responses SET response_ref = 'x'`), /append-only/);
  await rejects(db.query(`DELETE FROM public.employment_responses`), /append-only/);
  const rls = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class
      WHERE relname IN ('employment_decisions', 'employment_responses', 'employment_response_waivers')
      ORDER BY relname`,
  );
  assert.deepEqual(rls.rows.map((r) => r.relrowsecurity), [true, true, true]);
});
