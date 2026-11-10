import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BPA-COUNSELING (features/feature-10-counseling.md FR-002, FR-003, FR-004):
// the referral minimum and the disclosure partitions are enforced in the
// database too: a decided disclosure and a policy version are append-only, and
// a referral must name a learner. MIGRATIONS_DIR lets a mutation run point at a
// copy of a migration with a guard neutralised.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const MIGRATIONS = [
  '20261110145311_counseling_case_notes.sql',
  '20261110151134_counseling_referral_minimum.sql',
  '20261110151701_counseling_disclosure.sql',
  '20261110152441_counseling_safeguarding_hold.sql',
];

const TENANT = '10000000-0000-0000-0000-000000000d01';
const SCHOOL = '20000000-0000-0000-0000-000000000d01';
const REFERRAL = '30000000-0000-0000-0000-000000000d01';
const CASE_ID = '40000000-0000-0000-0000-000000000d01';
const POLICY = '70000000-0000-0000-0000-000000000d01';
const DISCLOSURE = '80000000-0000-0000-0000-000000000d01';
const LEARNER = '90000000-0000-0000-0000-000000000d01';
const PROFESSIONAL = '50000000-0000-0000-0000-000000000d01';
const DIGEST = 'a'.repeat(64);

const open = [];

after(async () => {
  await Promise.all(open.map((database) => database.close()));
});

async function setupDatabase() {
  const database = new PGlite();
  open.push(database);
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (
      tenant_id uuid NOT NULL REFERENCES tenants(id),
      id uuid NOT NULL,
      PRIMARY KEY (id),
      UNIQUE (tenant_id, id)
    );
    INSERT INTO tenants (id) VALUES ('${TENANT}');
    INSERT INTO organizations (tenant_id, id) VALUES ('${TENANT}', '${SCHOOL}');
  `);
  for (const name of MIGRATIONS) {
    await database.exec(await readFile(join(migrationsDirectory, name), 'utf8'));
  }
  return database;
}

async function refused(promise) {
  await assert.rejects(promise);
}

test('FR-004: a referral must name a learner (no minimum-less referral row)', async () => {
  const database = await setupDatabase();
  await refused(
    database.exec(`
      INSERT INTO counseling_referrals (tenant_id, organization_id, referrer_principal_id,
        category_code, intent_id, request_digest)
      VALUES ('${TENANT}', '${SCHOOL}', '${PROFESSIONAL}', 'wellbeing',
        '60000000-0000-0000-0000-000000000d01', '${DIGEST}');
    `),
  );
});

test('FR-003: a policy version and a decided disclosure are append-only', async () => {
  const database = await setupDatabase();
  await database.exec(`
    INSERT INTO counseling_referrals (id, tenant_id, organization_id, referrer_principal_id,
      learner_id, category_code, intent_id, request_digest)
    VALUES ('${REFERRAL}', '${TENANT}', '${SCHOOL}', '${PROFESSIONAL}', '${LEARNER}',
      'wellbeing', '60000000-0000-0000-0000-000000000d02', '${DIGEST}');
    INSERT INTO counseling_cases (id, tenant_id, organization_id, referral_id)
    VALUES ('${CASE_ID}', '${TENANT}', '${SCHOOL}', '${REFERRAL}');
    INSERT INTO counseling_policy_versions (id, tenant_id, organization_id, version,
      lawful_bases, separation_of_duty_required, published_by)
    VALUES ('${POLICY}', '${TENANT}', '${SCHOOL}', 1, ARRAY['statutory_duty'], true, '${PROFESSIONAL}');
    INSERT INTO counseling_disclosures (id, tenant_id, organization_id, case_id, reason,
      recipient, lawful_basis_code, fields, urgency, policy_version, requested_by,
      intent_id, request_digest)
    VALUES ('${DISCLOSURE}', '${TENANT}', '${SCHOOL}', '${CASE_ID}', 'safeguarding referral',
      'district office', 'statutory_duty', ARRAY['case_summary'], 'ROUTINE', 1,
      '${PROFESSIONAL}', '60000000-0000-0000-0000-000000000d03', '${DIGEST}');
  `);
  const pending = await database.query(
    `SELECT state FROM counseling_disclosures WHERE id = '${DISCLOSURE}'`,
  );
  assert.equal(pending.rows[0].state, 'PENDING');

  await database.exec(`
    UPDATE counseling_disclosures SET state = 'APPROVED', decided_at = now(),
      decided_by = '${PROFESSIONAL}', decision_intent_id = '60000000-0000-0000-0000-000000000d04',
      decision_digest = '${DIGEST}'
    WHERE id = '${DISCLOSURE}';
  `);
  await refused(
    database.exec(`UPDATE counseling_disclosures SET state = 'REJECTED' WHERE id = '${DISCLOSURE}';`),
  );
  await refused(database.exec(`DELETE FROM counseling_disclosures WHERE id = '${DISCLOSURE}';`));
  await refused(
    database.exec(`UPDATE counseling_policy_versions SET lawful_bases = ARRAY['x'] WHERE id = '${POLICY}';`),
  );
});

test('FR-003: a policy version with no lawful basis cannot be published (no default)', async () => {
  const database = await setupDatabase();
  await refused(
    database.exec(`
      INSERT INTO counseling_policy_versions (tenant_id, organization_id, version,
        lawful_bases, separation_of_duty_required, published_by)
      VALUES ('${TENANT}', '${SCHOOL}', 1, ARRAY[]::text[], false, '${PROFESSIONAL}');
    `),
  );
});

test('FR-005: a safeguarding hold is released once, is never deleted, and a legal hold blocks release', async () => {
  const database = await setupDatabase();
  const HOLD = '81000000-0000-0000-0000-000000000d01';
  const LEGAL_HOLD = '81000000-0000-0000-0000-000000000d02';
  await database.exec(`
    INSERT INTO counseling_referrals (id, tenant_id, organization_id, referrer_principal_id,
      learner_id, category_code, intent_id, request_digest)
    VALUES ('${REFERRAL}', '${TENANT}', '${SCHOOL}', '${PROFESSIONAL}', '${LEARNER}',
      'wellbeing', '60000000-0000-0000-0000-000000000d05', '${DIGEST}');
    INSERT INTO counseling_cases (id, tenant_id, organization_id, referral_id)
    VALUES ('${CASE_ID}', '${TENANT}', '${SCHOOL}', '${REFERRAL}');
    INSERT INTO counseling_safeguarding_holds (id, tenant_id, organization_id, case_id,
      purpose, retention_authority_ref, legal_hold, placed_by, intent_id, request_digest)
    VALUES ('${HOLD}', '${TENANT}', '${SCHOOL}', '${CASE_ID}', 'child_protection',
      'RET-2026-0041', false, '${PROFESSIONAL}', '60000000-0000-0000-0000-000000000d06', '${DIGEST}'),
      ('${LEGAL_HOLD}', '${TENANT}', '${SCHOOL}', '${CASE_ID}', 'legal_claim',
      'RET-2026-0042', true, '${PROFESSIONAL}', '60000000-0000-0000-0000-000000000d07', '${DIGEST}');
  `);
  await database.exec(`
    UPDATE counseling_safeguarding_holds SET state = 'RELEASED', released_at = now(),
      release_authority_ref = 'RET-REL-7' WHERE id = '${HOLD}';
  `);
  await refused(
    database.exec(`UPDATE counseling_safeguarding_holds SET state = 'ACTIVE' WHERE id = '${HOLD}';`),
  );
  await refused(database.exec(`DELETE FROM counseling_safeguarding_holds WHERE id = '${HOLD}';`));
  await refused(
    database.exec(`
      UPDATE counseling_safeguarding_holds SET state = 'RELEASED', released_at = now(),
        release_authority_ref = 'RET-REL-8' WHERE id = '${LEGAL_HOLD}';
    `),
  );
});
