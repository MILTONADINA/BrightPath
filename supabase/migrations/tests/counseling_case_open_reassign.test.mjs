import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BPA-COUNSELING FR-004 and FR-007: the database backs one case per referral, one
// intent per case, and at most one open assignment interval per case. MIGRATIONS_DIR
// lets a mutation run a copy with the open-interval index removed.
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
];

const TENANT = '10000000-0000-0000-0000-000000000e01';
const SCHOOL = '20000000-0000-0000-0000-000000000e01';
const REFERRAL = '30000000-0000-0000-0000-000000000e01';
const CASE_ID = '40000000-0000-0000-0000-000000000e01';
const LEARNER = '90000000-0000-0000-0000-000000000e01';
const PROFESSIONAL = '50000000-0000-0000-0000-000000000e01';
const NEXT = '50000000-0000-0000-0000-000000000e02';
const DIGEST = 'c'.repeat(64);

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
    VALUES ('${REFERRAL}', '${TENANT}', '${SCHOOL}', '${PROFESSIONAL}', '${LEARNER}',
      'wellbeing', '60000000-0000-0000-0000-000000000e01', '${DIGEST}');
  `);
  return database;
}

function caseInsert(id, intent) {
  return `
    INSERT INTO counseling_cases (id, tenant_id, organization_id, referral_id, intent_id, request_digest)
    VALUES ('${id}', '${TENANT}', '${SCHOOL}', '${REFERRAL}', '${intent}', '${DIGEST}');
  `;
}

function assignmentInsert(caseId, principal) {
  return `
    INSERT INTO counseling_case_assignments (tenant_id, organization_id, case_id,
      professional_principal_id, assigned_by)
    VALUES ('${TENANT}', '${SCHOOL}', '${caseId}', '${principal}', '${PROFESSIONAL}');
  `;
}

test('FR-004: a referral has at most one case', async () => {
  const database = await setupDatabase();
  await database.exec(caseInsert(CASE_ID, '61000000-0000-0000-0000-000000000e01'));
  await assert.rejects(
    database.exec(caseInsert('40000000-0000-0000-0000-000000000e02', '61000000-0000-0000-0000-000000000e02')),
  );
});

test('FR-007: a case has at most one open assignment interval; a closed one allows the next', async () => {
  const database = await setupDatabase();
  await database.exec(caseInsert(CASE_ID, '61000000-0000-0000-0000-000000000e03'));
  await database.exec(assignmentInsert(CASE_ID, PROFESSIONAL));
  await assert.rejects(database.exec(assignmentInsert(CASE_ID, NEXT)));
  await database.exec(`
    UPDATE counseling_case_assignments SET effective_to = GREATEST(now(), effective_from + interval '1 millisecond')
    WHERE case_id = '${CASE_ID}' AND effective_to IS NULL;
  `);
  await database.exec(assignmentInsert(CASE_ID, NEXT));
  const openRows = await database.query(
    `SELECT count(*)::int AS n FROM counseling_case_assignments WHERE case_id = '${CASE_ID}' AND effective_to IS NULL`,
  );
  assert.equal(openRows.rows[0].n, 1);
});
