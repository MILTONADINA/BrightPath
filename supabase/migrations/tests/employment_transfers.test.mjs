// Run: node --test supabase/migrations/tests/employment_transfers.test.mjs
// Applies the real migrations to PGlite and proves the FR-018 / US-16.5 database
// guarantees: the transfer policy kind is admitted, a transfer names a different
// destination school, needs verified consent or a legal-requirement reference, is
// bound to a policy version of the source AND of the destination school, links prior
// history within the same staff member, carries no compensation column, is
// append-only, and RLS is on.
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
const SOURCE = '70000000-0000-4000-8000-000000000001';
const DESTINATION = '70000000-0000-4000-8000-000000000002';
const STAFF = '80000000-0000-4000-8000-000000000001';
const OTHER_STAFF = '80000000-0000-4000-8000-000000000002';
const SOURCE_POLICY = 'd0000000-0000-4000-8000-000000000001';
const DESTINATION_POLICY = 'd0000000-0000-4000-8000-000000000002';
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
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${SOURCE}', '${TENANT}'), ('${DESTINATION}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}'), ('${OTHER_STAFF}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  for (const name of [
    '20261110084246_employment_protected_transitions.sql',
    '20261110103137_employment_complaint_intake.sql',
    '20261110104901_employment_findings.sql',
    '20261110114643_employment_redundancy_proposals.sql',
    '20261112063635_16_employment_decisions.sql',
    '20261112070420_16_employment_transfers.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  return db;
}

function insertPolicy(db, id, org, kind = 'transfer') {
  return db.query(
    `INSERT INTO public.employment_policy_versions
       (id, tenant_id, organization_id, jurisdiction, policy_kind, version_no, rules, effective_from, created_by)
     VALUES ($1, $2, $3, 'KE', $4, 1, '{}'::jsonb, '2026-01-01', $5)`,
    [id, TENANT, org, kind, ACTOR],
  );
}

async function seedPolicies(db) {
  await insertPolicy(db, SOURCE_POLICY, SOURCE);
  await insertPolicy(db, DESTINATION_POLICY, DESTINATION);
}

function insertTransfer(db, intent, overrides = {}) {
  const row = {
    id: null,
    staff: STAFF,
    destination: DESTINATION,
    consentRef: 'consent-1',
    consentVerified: true,
    legalRef: null,
    sourcePolicy: SOURCE_POLICY,
    destinationPolicy: DESTINATION_POLICY,
    prior: null,
    ...overrides,
  };
  return db.query(
    `INSERT INTO public.employment_transfers
       (id, tenant_id, organization_id, destination_organization_id, staff_id, intent_id, effective_date,
        effective_terms_ref, consent_ref, consent_verified, legal_requirement_ref,
        source_policy_version_id, destination_policy_version_id, prior_transfer_id, recorded_by)
     VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6, '2027-01-06', 'terms-1',
             $7, $8, $9, $10, $11, $12, $13)`,
    [row.id, TENANT, SOURCE, row.destination, row.staff, intent, row.consentRef, row.consentVerified,
      row.legalRef, row.sourcePolicy, row.destinationPolicy, row.prior, ACTOR],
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

test('FR-022 the transfer policy kind is admitted; transfer is still not an exit transition type', async () => {
  const db = await migrated();
  await insertPolicy(db, SOURCE_POLICY, SOURCE, 'transfer');
  await rejects(
    db.query(
      `INSERT INTO public.employment_transitions
         (tenant_id, organization_id, staff_id, transition_type, intent_id, effective_date,
          policy_version_id, evidence_ref, recorded_by)
       VALUES ($1, $2, $3, 'transfer', gen_random_uuid(), '2027-01-06', $4, 'e', $5)`,
      [TENANT, SOURCE, STAFF, SOURCE_POLICY, ACTOR],
    ),
    /transition_type_check/,
  );
});

test('FR-018 a transfer is recorded with terms, verified consent and both school policies', async () => {
  const db = await migrated();
  await seedPolicies(db);
  await insertTransfer(db, 'f8000000-0000-4000-8000-000000000001');
});

test('FR-018 a transfer needs a different destination and verified consent or a legal requirement', async () => {
  const db = await migrated();
  await seedPolicies(db);
  await rejects(
    insertTransfer(db, 'f8000000-0000-4000-8000-000000000002', { destination: SOURCE, destinationPolicy: SOURCE_POLICY }),
    /employment_transfers_distinct_schools/,
  );
  await rejects(
    insertTransfer(db, 'f8000000-0000-4000-8000-000000000003', { consentVerified: false }),
    /employment_transfers_basis/,
  );
  await insertTransfer(db, 'f8000000-0000-4000-8000-000000000004', {
    consentRef: null,
    consentVerified: false,
    legalRef: 'statute-1',
  });
});

test('FR-018 each policy version must belong to its own school', async () => {
  const db = await migrated();
  await seedPolicies(db);
  await rejects(
    insertTransfer(db, 'f8000000-0000-4000-8000-000000000005', { destinationPolicy: SOURCE_POLICY }),
    /employment_transfers_destination_policy_fk/,
  );
  await rejects(
    insertTransfer(db, 'f8000000-0000-4000-8000-000000000006', { sourcePolicy: DESTINATION_POLICY }),
    /employment_transfers_source_policy_fk/,
  );
});

test('US-16.5 prior history links only within the same staff member and no pay column exists', async () => {
  const db = await migrated();
  await seedPolicies(db);
  const first = 'f9000000-0000-4000-8000-000000000001';
  await insertTransfer(db, 'f8000000-0000-4000-8000-000000000007', { id: first });
  await rejects(
    insertTransfer(db, 'f8000000-0000-4000-8000-000000000008', { staff: OTHER_STAFF, prior: first }),
    /employment_transfers_prior_fk/,
  );
  await insertTransfer(db, 'f8000000-0000-4000-8000-000000000009', { prior: first });
  const cols = await db.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'employment_transfers'`,
  );
  const names = cols.rows.map((r) => r.column_name);
  for (const forbidden of ['salary', 'grade', 'bank_account_number', 'department']) {
    assert.ok(!names.includes(forbidden), `unexpected column ${forbidden}`);
  }
});

test('FR-018 transfers are append-only and RLS is on', async () => {
  const db = await migrated();
  await seedPolicies(db);
  await insertTransfer(db, 'f8000000-0000-4000-8000-00000000000a');
  await rejects(db.query(`UPDATE public.employment_transfers SET effective_terms_ref = 'x'`), /append-only/);
  await rejects(db.query(`DELETE FROM public.employment_transfers`), /append-only/);
  const rls = await db.query(`SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_transfers'`);
  assert.deepEqual(rls.rows.map((r) => r.relrowsecurity), [true]);
});
