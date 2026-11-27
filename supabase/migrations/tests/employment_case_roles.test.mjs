// Run: node --test supabase/migrations/tests/employment_case_roles.test.mjs
// Applies the real migrations to PGlite and proves the FR-020 / FR-021 database
// guarantees for employment_case_roles: closed role vocabulary, the assigner is never
// the assignee, one intent per tenant, at most one current role per (case, principal),
// same-scope complaint FK, append-only rows whose only permitted change is a one-shot
// revocation, RLS on with deny-direct policy, and the evidence disclosable flag that
// defaults to false.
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
const COMPLAINANT = '80000000-0000-4000-8000-000000000001';
const SUBJECT = '80000000-0000-4000-8000-000000000002';
const COMPLAINT = 'b0000000-0000-4000-8000-000000000001';
const ASSIGNER = '90000000-0000-4000-8000-000000000001';
const INVESTIGATOR = '90000000-0000-4000-8000-000000000002';
const OFFICER = '90000000-0000-4000-8000-000000000003';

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
  INSERT INTO public.staff (id, tenant_id) VALUES ('${COMPLAINANT}', '${TENANT}'), ('${SUBJECT}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  for (const name of [
    '20261110124003_employment_protected_transitions.sql',
    '20261110124012_employment_appeals_restorations.sql',
    '20261110124030_employment_complaint_intake.sql',
    '20261110124033_employment_findings.sql',
    '20261110124047_employment_complaint_case_states.sql',
    '20261110124050_employment_investigations.sql',
    '20261110124054_employment_redundancy_proposals.sql',
    '20261110124500_16_employment_decisions.sql',
    '20261110124550_16_employment_case_roles_completion_remedies.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  await db.query(
    `INSERT INTO public.employment_complaints
       (id, tenant_id, organization_id, complainant_staff_id, intent_id, category, allegation_ref)
     VALUES ($1, $2, $3, $4, 'f1000000-0000-4000-8000-000000000001', 'workplace_grievance', 'ref-1')`,
    [COMPLAINT, TENANT, ORG, COMPLAINANT],
  );
  return db;
}

function assign(db, intent, overrides = {}) {
  const row = {
    org: ORG,
    principal: INVESTIGATOR,
    role: 'investigator',
    reason: 'assigned by policy',
    assigner: ASSIGNER,
    ...overrides,
  };
  return db.query(
    `INSERT INTO public.employment_case_roles
       (tenant_id, organization_id, complaint_id, principal_id, role, reason, intent_id, assigned_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [TENANT, row.org, COMPLAINT, row.principal, row.role, row.reason, intent, row.assigner],
  );
}

after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

test('assigns a role and rejects a role outside the closed vocabulary', async () => {
  const db = await migrated();
  await assign(db, 'a0000000-0000-4000-8000-000000000001');
  await assert.rejects(
    assign(db, 'a0000000-0000-4000-8000-000000000002', { principal: OFFICER, role: 'admin' }),
    /check/i,
  );
});

test('the assigner can never be the assignee', async () => {
  const db = await migrated();
  await assert.rejects(
    assign(db, 'a0000000-0000-4000-8000-000000000001', { assigner: INVESTIGATOR }),
    /employment_case_roles_not_self_assigned/,
  );
});

test('an intent id is used once per tenant', async () => {
  const db = await migrated();
  await assign(db, 'a0000000-0000-4000-8000-000000000001');
  await assert.rejects(
    assign(db, 'a0000000-0000-4000-8000-000000000001', { principal: OFFICER, role: 'finding_officer' }),
    /employment_case_roles_intent_key/,
  );
});

test('a principal holds at most one current role per case until revoked', async () => {
  const db = await migrated();
  const first = await assign(db, 'a0000000-0000-4000-8000-000000000001');
  await assert.rejects(
    assign(db, 'a0000000-0000-4000-8000-000000000002', { role: 'decision_maker' }),
    /uq_employment_case_roles_current_principal/,
  );
  await db.query(
    `UPDATE public.employment_case_roles SET revoked_at = now(), revoked_by = $2 WHERE id = $1`,
    [first.rows[0].id, ASSIGNER],
  );
  await assign(db, 'a0000000-0000-4000-8000-000000000003', { role: 'decision_maker' });
});

test('the complaint must belong to the same tenant and school', async () => {
  const db = await migrated();
  await assert.rejects(
    assign(db, 'a0000000-0000-4000-8000-000000000001', { org: OTHER_ORG }),
    /employment_case_roles_complaint_fk/,
  );
});

test('rows are append-only: only a one-shot revocation is allowed', async () => {
  const db = await migrated();
  const { rows } = await assign(db, 'a0000000-0000-4000-8000-000000000001');
  const id = rows[0].id;
  await assert.rejects(
    db.query(`UPDATE public.employment_case_roles SET role = 'decision_maker' WHERE id = $1`, [id]),
    /append-only/,
  );
  await assert.rejects(
    db.query(`UPDATE public.employment_case_roles SET revoked_at = now() WHERE id = $1`, [id]),
    /employment_case_roles_revocation_pair/,
  );
  await db.query(
    `UPDATE public.employment_case_roles SET revoked_at = now(), revoked_by = $2 WHERE id = $1`,
    [id, ASSIGNER],
  );
  await assert.rejects(
    db.query(
      `UPDATE public.employment_case_roles SET revoked_at = now(), revoked_by = $2 WHERE id = $1`,
      [id, ASSIGNER],
    ),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.employment_case_roles WHERE id = $1`, [id]),
    /append-only/,
  );
});

test('RLS is enabled with a deny-direct policy for client roles', async () => {
  const db = await migrated();
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.employment_case_roles'::regclass`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  const policies = await db.query(
    `SELECT policyname, qual, with_check FROM pg_policies WHERE tablename = 'employment_case_roles'`,
  );
  assert.equal(policies.rows.length, 1);
  assert.equal(policies.rows[0].policyname, 'employment_case_roles_deny_direct');
  assert.equal(policies.rows[0].qual, 'false');
  assert.equal(policies.rows[0].with_check, 'false');
});

test('evidence items carry a disclosable_to_subject flag that defaults to false', async () => {
  const db = await migrated();
  const column = await db.query(
    `SELECT data_type, is_nullable, column_default FROM information_schema.columns
      WHERE table_name = 'employment_evidence_items' AND column_name = 'disclosable_to_subject'`,
  );
  assert.equal(column.rows.length, 1);
  assert.equal(column.rows[0].data_type, 'boolean');
  assert.equal(column.rows[0].is_nullable, 'NO');
  assert.equal(column.rows[0].column_default, 'false');
});
