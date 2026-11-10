import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BPA-COUNSELING FR-004 (features/feature-10-counseling.md data model): a
// referral must name a learner of its own school and tenant. The database
// enforces it with a composite foreign key onto students. The students table
// is a stub here: the real table is out of scope for this migration test.
// MIGRATIONS_DIR lets a mutation run point at a copy of the migration with the
// key neutralised.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const MIGRATIONS = [
  '20261110124035_counseling_case_notes.sql',
  '20261110124039_counseling_referral_minimum.sql',
  '20261110124051_counseling_referral_learner_fk.sql',
];

const TENANT = '10000000-0000-0000-0000-000000000f01';
const OTHER_TENANT = '10000000-0000-0000-0000-000000000f02';
const SCHOOL = '20000000-0000-0000-0000-000000000f01';
const OTHER_SCHOOL = '20000000-0000-0000-0000-000000000f02';
const PROFESSIONAL = '50000000-0000-0000-0000-000000000f01';
const LEARNER = '90000000-0000-0000-0000-000000000f01';
const OTHER_SCHOOL_LEARNER = '90000000-0000-0000-0000-000000000f02';
const OTHER_TENANT_LEARNER = '90000000-0000-0000-0000-000000000f03';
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
    CREATE TABLE students (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL
    );
    -- The same key 20260902090000_boarding_organization_ownership.sql creates.
    CREATE UNIQUE INDEX idx_students_tenant_org_identity
      ON students (tenant_id, organization_id, id);
    INSERT INTO tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
    INSERT INTO organizations (tenant_id, id) VALUES
      ('${TENANT}', '${SCHOOL}'), ('${TENANT}', '${OTHER_SCHOOL}');
    INSERT INTO students (id, tenant_id, organization_id) VALUES
      ('${LEARNER}', '${TENANT}', '${SCHOOL}'),
      ('${OTHER_SCHOOL_LEARNER}', '${TENANT}', '${OTHER_SCHOOL}'),
      ('${OTHER_TENANT_LEARNER}', '${OTHER_TENANT}', '${SCHOOL}');
  `);
  for (const name of MIGRATIONS) {
    await database.exec(await readFile(join(migrationsDirectory, name), 'utf8'));
  }
  return database;
}

function referralInsert(learnerId, tenantId, schoolId, intent) {
  return `
    INSERT INTO counseling_referrals (tenant_id, organization_id, referrer_principal_id,
      learner_id, category_code, intent_id, request_digest)
    VALUES ('${tenantId}', '${schoolId}', '${PROFESSIONAL}', '${learnerId}',
      'wellbeing', '${intent}', '${DIGEST}');
  `;
}

test('FR-004: a referral for a learner of the same school and tenant is stored', async () => {
  const database = await setupDatabase();
  await database.exec(
    referralInsert(LEARNER, TENANT, SCHOOL, '60000000-0000-0000-0000-000000000f01'),
  );
  const stored = await database.query(
    `SELECT count(*)::int AS n FROM counseling_referrals WHERE learner_id = '${LEARNER}'`,
  );
  assert.equal(stored.rows[0].n, 1);
});

test('FR-004: a referral for a learner of another school is refused by the database', async () => {
  const database = await setupDatabase();
  await assert.rejects(
    database.exec(
      referralInsert(
        OTHER_SCHOOL_LEARNER,
        TENANT,
        SCHOOL,
        '60000000-0000-0000-0000-000000000f02',
      ),
    ),
  );
});

test('FR-004: a referral for a learner of another tenant is refused by the database', async () => {
  const database = await setupDatabase();
  await assert.rejects(
    database.exec(
      referralInsert(
        OTHER_TENANT_LEARNER,
        TENANT,
        SCHOOL,
        '60000000-0000-0000-0000-000000000f03',
      ),
    ),
  );
});

test('FR-004: a referral naming no existing learner is refused by the database', async () => {
  const database = await setupDatabase();
  await assert.rejects(
    database.exec(
      referralInsert(
        '90000000-0000-0000-0000-000000000f99',
        TENANT,
        SCHOOL,
        '60000000-0000-0000-0000-000000000f04',
      ),
    ),
  );
});
