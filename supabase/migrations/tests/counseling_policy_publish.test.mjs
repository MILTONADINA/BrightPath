import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BPA-COUNSELING FR-003 (LB-08): counseling policy publication is enforced in the
// database too. A draft is append-only; a version that came from a draft must
// carry the competent authority's approval reference; one draft publishes at
// most once. MIGRATIONS_DIR lets a mutation run a copy with a guard removed.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const MIGRATIONS = [
  '20261110124035_counseling_case_notes.sql',
  '20261110124039_counseling_referral_minimum.sql',
  '20261110124043_counseling_disclosure.sql',
  '20261110124051_counseling_referral_learner_fk.sql',
  '20261110124054_counseling_policy_publish.sql',
];

const TENANT = '10000000-0000-0000-0000-000000000e01';
const SCHOOL = '20000000-0000-0000-0000-000000000e01';
const PUBLISHER = '50000000-0000-0000-0000-000000000e01';
const DRAFT = '71000000-0000-0000-0000-000000000e01';
const DRAFT_TWO = '71000000-0000-0000-0000-000000000e02';
const DIGEST = 'b'.repeat(64);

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
  `);
  for (const name of MIGRATIONS) {
    await database.exec(await readFile(join(migrationsDirectory, name), 'utf8'));
  }
  return database;
}

function draftInsert(id, intent) {
  return `
    INSERT INTO counseling_policy_drafts (id, tenant_id, organization_id, lawful_bases,
      separation_of_duty_required, drafted_by, intent_id, request_digest)
    VALUES ('${id}', '${TENANT}', '${SCHOOL}', ARRAY['statutory_duty'], true,
      '${PUBLISHER}', '${intent}', '${DIGEST}');
  `;
}

function versionInsert(version, draftId, approval, intent) {
  return `
    INSERT INTO counseling_policy_versions (tenant_id, organization_id, version,
      lawful_bases, separation_of_duty_required, published_by, source_draft_id,
      approved_by_ref, publish_intent_id, publish_digest)
    VALUES ('${TENANT}', '${SCHOOL}', ${version}, ARRAY['statutory_duty'], true,
      '${PUBLISHER}', ${draftId ? `'${draftId}'` : 'NULL'},
      ${approval ? `'${approval}'` : 'NULL'}, '${intent}', '${DIGEST}');
  `;
}

test('FR-003: a policy draft is append-only (UPDATE and DELETE refused)', async () => {
  const database = await setupDatabase();
  await database.exec(draftInsert(DRAFT, '72000000-0000-0000-0000-000000000e01'));
  await assert.rejects(
    database.exec(`UPDATE counseling_policy_drafts SET lawful_bases = ARRAY['x'] WHERE id = '${DRAFT}';`),
  );
  await assert.rejects(
    database.exec(`DELETE FROM counseling_policy_drafts WHERE id = '${DRAFT}';`),
  );
});

test('FR-003: a version that came from a draft must carry the approval reference', async () => {
  const database = await setupDatabase();
  await database.exec(draftInsert(DRAFT, '72000000-0000-0000-0000-000000000e02'));
  await assert.rejects(
    database.exec(
      versionInsert(1, DRAFT, null, '73000000-0000-0000-0000-000000000e01'),
    ),
  );
  await database.exec(
    versionInsert(1, DRAFT, 'COUNSEL-DECISION-2026-11', '73000000-0000-0000-0000-000000000e02'),
  );
  const stored = await database.query(
    `SELECT approved_by_ref FROM counseling_policy_versions WHERE source_draft_id = '${DRAFT}'`,
  );
  assert.equal(stored.rows[0].approved_by_ref, 'COUNSEL-DECISION-2026-11');
});

test('FR-003: one draft publishes at most once', async () => {
  const database = await setupDatabase();
  await database.exec(draftInsert(DRAFT, '72000000-0000-0000-0000-000000000e03'));
  await database.exec(
    versionInsert(1, DRAFT, 'COUNSEL-DECISION-2026-11', '73000000-0000-0000-0000-000000000e03'),
  );
  await assert.rejects(
    database.exec(
      versionInsert(2, DRAFT, 'COUNSEL-DECISION-2026-12', '73000000-0000-0000-0000-000000000e04'),
    ),
  );
});

test('FR-003: a published version stays immutable and a second draft can publish as the next version', async () => {
  const database = await setupDatabase();
  await database.exec(draftInsert(DRAFT, '72000000-0000-0000-0000-000000000e04'));
  await database.exec(draftInsert(DRAFT_TWO, '72000000-0000-0000-0000-000000000e05'));
  await database.exec(
    versionInsert(1, DRAFT, 'COUNSEL-DECISION-2026-11', '73000000-0000-0000-0000-000000000e05'),
  );
  await database.exec(
    versionInsert(2, DRAFT_TWO, 'COUNSEL-DECISION-2026-12', '73000000-0000-0000-0000-000000000e06'),
  );
  await assert.rejects(
    database.exec(
      `UPDATE counseling_policy_versions SET lawful_bases = ARRAY['x'] WHERE version = 1;`,
    ),
  );
});
