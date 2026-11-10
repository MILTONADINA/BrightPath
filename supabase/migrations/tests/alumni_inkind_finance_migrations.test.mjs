import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// Behaviour proof for features/feature-44-alumni-contribution-model.md
// (FR-005, FR-008, US-44.3, US-44.4). Applies the real alumni contribution
// migrations in order to in-process PGlite with stub parent tables.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationDirectory = join(thisDirectory, '..');
const migrations = [
  '20261110090613_alumni_contribution_families.sql',
  '20261110095612_alumni_inkind_acceptance_versions.sql',
  '20261110101828_alumni_finance_settlement_link_unique.sql',
  '20261110105110_alumni_inkind_custody_completion.sql',
];

const TENANT = '10000000-0000-0000-0000-000000000044';
const ALUMNUS = '20000000-0000-0000-0000-000000000044';
const LEGACY = '30000000-0000-0000-0000-000000000044';
const SCHOOL = '50000000-0000-0000-0000-000000000044';
const SETTLEMENT = '40000000-0000-0000-0000-000000000044';
const POLICY = '60000000-0000-0000-0000-000000000044';

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase() {
  const database = new PGlite();
  openDatabases.push(database);
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (id uuid PRIMARY KEY);
    CREATE TABLE alumni (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
    CREATE TABLE alumni_contributions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id),
      alumni_id uuid NOT NULL REFERENCES alumni(id),
      contribution_type varchar(50) NOT NULL,
      amount numeric(12, 2),
      currency varchar(3),
      status varchar(50) DEFAULT 'received',
      tax_deductible boolean DEFAULT false,
      tax_receipt_issued boolean DEFAULT false,
      receipt_issued boolean DEFAULT false,
      receipt_number varchar(100)
    );
    CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
      LANGUAGE sql AS 'SELECT NULL::uuid';
    CREATE FUNCTION public.is_platform_admin() RETURNS boolean
      LANGUAGE sql AS 'SELECT false';
    INSERT INTO tenants (id) VALUES ('${TENANT}');
    INSERT INTO organizations (id) VALUES ('${SCHOOL}');
    INSERT INTO alumni (id, tenant_id) VALUES ('${ALUMNUS}', '${TENANT}');
    INSERT INTO alumni_contributions (id, tenant_id, alumni_id, contribution_type, amount, currency, status)
      VALUES ('${LEGACY}', '${TENANT}', '${ALUMNUS}', 'financial', 5000.00, 'KES', 'received');
  `);
  for (const file of migrations) {
    await database.exec(await readFile(join(migrationDirectory, file), 'utf8'));
  }
  return database;
}

async function insertFinanceFamily(database, settlement) {
  return database.query(
    `INSERT INTO alumni_contribution_families
       (tenant_id, alumni_id, leaf_organization_id, family, state, finance_settlement_id)
     VALUES ($1, $2, $3, 'finance', 'RECEIVED_SETTLED', $4)`,
    [TENANT, ALUMNUS, SCHOOL, settlement],
  );
}

async function insertInKindFamily(database) {
  const result = await database.query(
    `INSERT INTO alumni_contribution_families
       (tenant_id, alumni_id, leaf_organization_id, family, state, in_kind_aggregate_id)
     VALUES ($1, $2, $3, 'in_kind', 'OFFERED', gen_random_uuid())
     RETURNING id`,
    [TENANT, ALUMNUS, SCHOOL],
  );
  return result.rows[0].id;
}

async function insertPolicy(database) {
  await database.query(
    `INSERT INTO valuation_policy_versions
       (id, tenant_id, organization_id, version_no, policy_reference, approved_at)
     VALUES ($1, $2, $3, 1, 'counsel-approved-policy', now())`,
    [POLICY, TENANT, SCHOOL],
  );
}

test('FR-005 one finance settlement backs at most one family in a tenant', async () => {
  const database = await setupDatabase();
  await insertFinanceFamily(database, SETTLEMENT);
  await assert.rejects(insertFinanceFamily(database, SETTLEMENT), {
    code: '23505',
  });
  // Records without a settlement reference are not constrained by the index.
  await database.query(
    `INSERT INTO alumni_contribution_families (tenant_id, alumni_id, family, state)
     VALUES ($1, $2, 'LEGACY_UNVERIFIED', 'LEGACY_UNVERIFIED')`,
    [TENANT, ALUMNUS],
  );
});

test('US-44.4 no valuation policy is seeded and an acceptance cannot cite a missing one', async () => {
  const database = await setupDatabase();
  const seeded = await database.query('SELECT count(*)::int AS n FROM valuation_policy_versions');
  assert.equal(seeded.rows[0].n, 0);
  const familyId = await insertInKindFamily(database);
  await assert.rejects(
    database.query(
      `INSERT INTO in_kind_acceptance_versions
         (tenant_id, contribution_family_id, version_no, valuation_policy_version_id, intent_id, accepted_at)
       VALUES ($1, $2, 1, gen_random_uuid(), 'accept-1', now())`,
      [TENANT, familyId],
    ),
    { code: '23503' },
  );
});

test('FR-008 a correction must point at an earlier acceptance version', async () => {
  const database = await setupDatabase();
  await insertPolicy(database);
  const familyId = await insertInKindFamily(database);
  await database.query(
    `INSERT INTO in_kind_acceptance_versions
       (tenant_id, contribution_family_id, version_no, valuation_policy_version_id, intent_id, accepted_at)
     VALUES ($1, $2, 1, $3, 'accept-1', now())`,
    [TENANT, familyId, POLICY],
  );
  await assert.rejects(
    database.query(
      `INSERT INTO in_kind_acceptance_versions
         (tenant_id, contribution_family_id, version_no, valuation_policy_version_id, intent_id, accepted_at,
          corrects_version_no, correction_reason)
       VALUES ($1, $2, 2, $3, 'correct-bad', now(), 2, 'self-reference')`,
      [TENANT, familyId, POLICY],
    ),
    { code: '23514' },
  );
  await database.query(
    `INSERT INTO in_kind_acceptance_versions
       (tenant_id, contribution_family_id, version_no, valuation_policy_version_id, intent_id, accepted_at,
        corrects_version_no, correction_reason, custody_outcome)
     VALUES ($1, $2, 2, $3, 'correct-1', now(), 1, 'two items not delivered', 'partially_received')`,
    [TENANT, familyId, POLICY],
  );
});

test('FR-008 a completion cannot confirm custody that was not received', async () => {
  const database = await setupDatabase();
  const familyId = await insertInKindFamily(database);
  await assert.rejects(
    database.query(
      `INSERT INTO in_kind_custody_completions
         (tenant_id, contribution_family_id, acceptance_version_no, evidence_reference, custody_outcome, intent_id, completed_at)
       VALUES ($1, $2, 1, 'receipt-1', 'not_received', 'complete-bad', now())`,
      [TENANT, familyId],
    ),
    { code: '23514' },
  );
});

test('FR-008 RLS is enabled on the new tenant-scoped tables', async () => {
  const database = await setupDatabase();
  const result = await database.query(
    `SELECT relname, relrowsecurity FROM pg_class
     WHERE relname IN ('valuation_policy_versions', 'in_kind_acceptance_versions', 'in_kind_custody_completions')`,
  );
  assert.equal(result.rows.length, 3);
  for (const row of result.rows) assert.equal(row.relrowsecurity, true, row.relname);
});
