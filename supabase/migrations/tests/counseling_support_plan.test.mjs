import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BPA-COUNSELING FR-006: the support plan partitions are enforced in the database.
// Plan versions and safety actions are append-only; a shared action is never deleted,
// is withdrawn at most once, and every other column is frozen. MIGRATIONS_DIR lets a
// mutation run a copy with the freeze guard removed.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const MIGRATIONS = [
  '20261110124207_counseling_case_notes.sql',
  '20261110124223_counseling_referral_minimum.sql',
  '20261110124230_counseling_disclosure.sql',
  '20261110124245_counseling_referral_learner_fk.sql',
  '20261110124257_counseling_case_open_reassign.sql',
  '20261110124303_counseling_support_plan.sql',
];

const TENANT = '10000000-0000-0000-0000-000000000f01';
const SCHOOL = '20000000-0000-0000-0000-000000000f01';
const REFERRAL = '30000000-0000-0000-0000-000000000f01';
const CASE_ID = '40000000-0000-0000-0000-000000000f01';
const LEARNER = '90000000-0000-0000-0000-000000000f01';
const COUNSELLOR = '50000000-0000-0000-0000-000000000f01';
const TEACHER = '50000000-0000-0000-0000-000000000f02';
const SHARE = '81000000-0000-0000-0000-000000000f01';
const SAFETY = '82000000-0000-0000-0000-000000000f01';
const PLAN = '83000000-0000-0000-0000-000000000f01';
const DIGEST = 'd'.repeat(64);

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
    CREATE TABLE students (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL
    );
    CREATE UNIQUE INDEX idx_students_tenant_org_identity
      ON students (tenant_id, organization_id, id);
    INSERT INTO tenants (id) VALUES ('${TENANT}');
    INSERT INTO organizations (tenant_id, id) VALUES ('${TENANT}', '${SCHOOL}');
    INSERT INTO students (id, tenant_id, organization_id) VALUES ('${LEARNER}', '${TENANT}', '${SCHOOL}');
  `);
  for (const name of MIGRATIONS) {
    await database.exec(await readFile(join(migrationsDirectory, name), 'utf8'));
  }
  await database.exec(`
    INSERT INTO counseling_referrals (id, tenant_id, organization_id, referrer_principal_id,
      learner_id, category_code, intent_id, request_digest)
    VALUES ('${REFERRAL}', '${TENANT}', '${SCHOOL}', '${COUNSELLOR}', '${LEARNER}',
      'wellbeing', '60000000-0000-0000-0000-000000000f01', '${DIGEST}');
    INSERT INTO counseling_cases (id, tenant_id, organization_id, referral_id)
    VALUES ('${CASE_ID}', '${TENANT}', '${SCHOOL}', '${REFERRAL}');
    INSERT INTO counseling_support_actions (id, tenant_id, organization_id, case_id,
      recipient_principal_id, action_text_encrypted, consent_ref, shared_by, intent_id, request_digest)
    VALUES ('${SHARE}', '${TENANT}', '${SCHOOL}', '${CASE_ID}', '${TEACHER}', 'ciphertext',
      'CONSENT-0041', '${COUNSELLOR}', '61000000-0000-0000-0000-000000000f01', '${DIGEST}');
  `);
  return database;
}

test('FR-006: a shared action is withdrawn once and never deleted', async () => {
  const database = await setupDatabase();
  await assert.rejects(
    database.exec(`DELETE FROM counseling_support_actions WHERE id = '${SHARE}';`),
  );
  await database.exec(`
    UPDATE counseling_support_actions SET revoked_at = now() WHERE id = '${SHARE}';
  `);
  await assert.rejects(
    database.exec(`UPDATE counseling_support_actions SET revoked_at = now() WHERE id = '${SHARE}';`),
  );
});

test('FR-006: a withdrawal may not change the recipient, the text or the consent reference', async () => {
  const database = await setupDatabase();
  await assert.rejects(
    database.exec(`
      UPDATE counseling_support_actions
      SET revoked_at = now(), recipient_principal_id = '${COUNSELLOR}'
      WHERE id = '${SHARE}';
    `),
  );
  await assert.rejects(
    database.exec(`
      UPDATE counseling_support_actions
      SET revoked_at = now(), consent_ref = 'CONSENT-OTHER'
      WHERE id = '${SHARE}';
    `),
  );
  await assert.rejects(
    database.exec(`UPDATE counseling_support_actions SET action_text_encrypted = 'x' WHERE id = '${SHARE}';`),
  );
});

test('FR-006: plan versions and safety actions are append-only, and a safety action needs no share', async () => {
  const database = await setupDatabase();
  await database.exec(`
    INSERT INTO counseling_support_plans (id, tenant_id, organization_id, case_id, version,
      goals_encrypted, authored_by, intent_id, request_digest)
    VALUES ('${PLAN}', '${TENANT}', '${SCHOOL}', '${CASE_ID}', 1, 'ciphertext',
      '${COUNSELLOR}', '61000000-0000-0000-0000-000000000f02', '${DIGEST}');
    INSERT INTO counseling_safety_actions (id, tenant_id, organization_id, case_id,
      action_code, recipient_principal_id, performed_by, intent_id, request_digest)
    VALUES ('${SAFETY}', '${TENANT}', '${SCHOOL}', '${CASE_ID}', 'WELFARE_CHECK',
      '${TEACHER}', '${COUNSELLOR}', '61000000-0000-0000-0000-000000000f03', '${DIGEST}');
  `);
  await assert.rejects(
    database.exec(`UPDATE counseling_support_plans SET goals_encrypted = 'x' WHERE id = '${PLAN}';`),
  );
  await assert.rejects(database.exec(`DELETE FROM counseling_support_plans WHERE id = '${PLAN}';`));
  await assert.rejects(
    database.exec(`UPDATE counseling_safety_actions SET action_code = 'OTHER' WHERE id = '${SAFETY}';`),
  );
  await assert.rejects(database.exec(`DELETE FROM counseling_safety_actions WHERE id = '${SAFETY}';`));
  // The safety row exists whether or not the share was withdrawn.
  await database.exec(`UPDATE counseling_support_actions SET revoked_at = now() WHERE id = '${SHARE}';`);
  const kept = await database.query(
    `SELECT count(*)::int AS n FROM counseling_safety_actions WHERE id = '${SAFETY}'`,
  );
  assert.equal(kept.rows[0].n, 1);
});
