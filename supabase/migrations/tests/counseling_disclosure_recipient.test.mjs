import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BPA-COUNSELING (features/feature-10-counseling.md FR-003): the recipient
// projection's column. A disclosure may name its recipient principal; none is
// defaulted, and an approved disclosure keeps the principal it was approved for.
// MIGRATIONS_DIR lets a mutation run point at a copy with a guard neutralised.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const MIGRATIONS = [
  '20261110124207_counseling_case_notes.sql',
  '20261110124223_counseling_referral_minimum.sql',
  '20261110124230_counseling_disclosure.sql',
  '20261110124237_counseling_safeguarding_hold.sql',
  '20261110124319_counseling_disclosure_recipient.sql',
];

const TENANT = '10000000-0000-0000-0000-000000000d11';
const SCHOOL = '20000000-0000-0000-0000-000000000d11';
const REFERRAL = '30000000-0000-0000-0000-000000000d11';
const CASE_ID = '40000000-0000-0000-0000-000000000d11';
const POLICY = '70000000-0000-0000-0000-000000000d11';
const DISCLOSURE = '80000000-0000-0000-0000-000000000d11';
const LEARNER = '90000000-0000-0000-0000-000000000d11';
const PROFESSIONAL = '50000000-0000-0000-0000-000000000d11';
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

const RECIPIENT = '99000000-0000-0000-0000-000000000d11';

async function seedCase(database) {
  await database.exec(`
    INSERT INTO counseling_referrals (id, tenant_id, organization_id, referrer_principal_id,
      learner_id, category_code, intent_id, request_digest)
    VALUES ('${REFERRAL}', '${TENANT}', '${SCHOOL}', '${PROFESSIONAL}', '${LEARNER}',
      'wellbeing', '60000000-0000-0000-0000-000000000d12', '${DIGEST}');
    INSERT INTO counseling_cases (id, tenant_id, organization_id, referral_id)
    VALUES ('${CASE_ID}', '${TENANT}', '${SCHOOL}', '${REFERRAL}');
  `);
}

function disclosureInsert(id, intent, principal) {
  return `
    INSERT INTO counseling_disclosures (id, tenant_id, organization_id, case_id, reason,
      recipient, recipient_principal_id, lawful_basis_code, fields, urgency, policy_version,
      requested_by, intent_id, request_digest)
    VALUES ('${id}', '${TENANT}', '${SCHOOL}', '${CASE_ID}', 'safeguarding referral',
      'district office', ${principal ? `'${principal}'` : 'NULL'}, 'statutory_duty',
      ARRAY['case_summary'], 'ROUTINE', 1, '${PROFESSIONAL}', '${intent}', '${DIGEST}');
  `;
}

test('FR-003: the recipient principal is optional and never defaulted', async () => {
  const database = await setupDatabase();
  const column = await database.query(`
    SELECT is_nullable, column_default FROM information_schema.columns
    WHERE table_name = 'counseling_disclosures' AND column_name = 'recipient_principal_id'
  `);
  assert.equal(column.rows.length, 1);
  assert.equal(column.rows[0].is_nullable, 'YES');
  assert.equal(column.rows[0].column_default, null);

  await seedCase(database);
  await database.exec(
    disclosureInsert(DISCLOSURE, '60000000-0000-0000-0000-000000000d13', null),
  );
  const stored = await database.query(
    `SELECT recipient_principal_id FROM counseling_disclosures WHERE id = '${DISCLOSURE}'`,
  );
  assert.equal(stored.rows[0].recipient_principal_id, null);
});

test('FR-003: an approved disclosure keeps its recipient principal (immutable once decided)', async () => {
  const database = await setupDatabase();
  await seedCase(database);
  await database.exec(
    disclosureInsert(DISCLOSURE, '60000000-0000-0000-0000-000000000d14', RECIPIENT),
  );
  await database.exec(`
    UPDATE counseling_disclosures SET state = 'APPROVED', decided_at = now(),
      decided_by = '${PROFESSIONAL}', decision_intent_id = '60000000-0000-0000-0000-000000000d15',
      decision_digest = '${DIGEST}'
    WHERE id = '${DISCLOSURE}';
  `);
  await refused(
    database.exec(
      `UPDATE counseling_disclosures SET recipient_principal_id = '${PROFESSIONAL}' WHERE id = '${DISCLOSURE}';`,
    ),
  );
  const stored = await database.query(
    `SELECT recipient_principal_id FROM counseling_disclosures WHERE id = '${DISCLOSURE}'`,
  );
  assert.equal(stored.rows[0].recipient_principal_id, RECIPIENT);
});

test('FR-003: the recipient list is served by a partial index on approved, addressed rows', async () => {
  const database = await setupDatabase();
  const index = await database.query(`
    SELECT indexdef FROM pg_indexes
    WHERE tablename = 'counseling_disclosures' AND indexname = 'counseling_disclosures_recipient_idx'
  `);
  assert.equal(index.rows.length, 1);
  assert.match(index.rows[0].indexdef, /recipient_principal_id IS NOT NULL/);
  assert.match(index.rows[0].indexdef, /APPROVED/);
});
