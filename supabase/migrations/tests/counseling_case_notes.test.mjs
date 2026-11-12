import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BPA-COUNSELING (features/feature-10-counseling.md, FR-001 and FR-007): the
// counseling case partitions are append-only where the spec says so, scoped by
// tenant and school in the database, and closed to client roles.
// MIGRATIONS_DIR lets a mutation run point at a copy of the migration with a
// guard neutralised.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const MIGRATION = '20261110145311_counseling_case_notes.sql';

const TENANT = '10000000-0000-0000-0000-000000000c01';
const OTHER_TENANT = '10000000-0000-0000-0000-000000000c02';
const SCHOOL_A = '20000000-0000-0000-0000-000000000c01';
const SCHOOL_B = '20000000-0000-0000-0000-000000000c02';
const REFERRAL = '30000000-0000-0000-0000-000000000c01';
const CASE_A = '40000000-0000-0000-0000-000000000c01';
const PROFESSIONAL = '50000000-0000-0000-0000-000000000c01';
const OTHER_PROFESSIONAL = '50000000-0000-0000-0000-000000000c02';
const DIGEST = 'a'.repeat(64);

async function setupDatabase() {
  const database = new PGlite();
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
    INSERT INTO tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
    INSERT INTO organizations (tenant_id, id) VALUES
      ('${TENANT}', '${SCHOOL_A}'), ('${TENANT}', '${SCHOOL_B}');
  `);
  await database.exec(
    await readFile(join(migrationsDirectory, MIGRATION), 'utf8'),
  );
  await database.exec(`
    INSERT INTO counseling_referrals (id, tenant_id, organization_id, referrer_principal_id,
      category_code, intent_id, request_digest)
    VALUES ('${REFERRAL}', '${TENANT}', '${SCHOOL_A}', '${PROFESSIONAL}', 'wellbeing',
      '60000000-0000-0000-0000-000000000c01', '${DIGEST}');
    INSERT INTO counseling_cases (id, tenant_id, organization_id, referral_id)
    VALUES ('${CASE_A}', '${TENANT}', '${SCHOOL_A}', '${REFERRAL}');
    INSERT INTO counseling_case_assignments (tenant_id, organization_id, case_id,
      professional_principal_id, assigned_by)
    VALUES ('${TENANT}', '${SCHOOL_A}', '${CASE_A}', '${PROFESSIONAL}', '${PROFESSIONAL}');
  `);
  return database;
}

async function withDatabase(run) {
  const database = await setupDatabase();
  try {
    await run(database);
  } finally {
    await database.close();
  }
}

const noteInsert = (version, intent, prev = 'NULL') => `
  INSERT INTO counseling_case_note_versions (tenant_id, organization_id, case_id,
    version, prev_version_id, author_principal_id, body_encrypted, intent_id, request_digest)
  VALUES ('${TENANT}', '${SCHOOL_A}', '${CASE_A}', ${version}, ${prev}, '${PROFESSIONAL}',
    'ciphertext-${version}', '${intent}', '${DIGEST}');
`;

test('FR-001: a stored note version is append-only; the backend role cannot update, delete or truncate it', () =>
  withDatabase(async (database) => {
  await database.exec(noteInsert(1, '70000000-0000-0000-0000-000000000c01'));

  await assert.rejects(
    database.exec(`UPDATE counseling_case_note_versions SET body_encrypted = 'edited'`),
    /append-only/,
  );
  await assert.rejects(
    database.exec('DELETE FROM counseling_case_note_versions'),
    /append-only/,
  );
  await database.exec('SET ROLE service_role');
  await assert.rejects(
    database.exec('TRUNCATE counseling_case_note_versions'),
    /permission denied/,
  );
  await assert.rejects(
    database.exec(`UPDATE counseling_case_note_versions SET body_encrypted = 'edited'`),
    /permission denied/,
  );
  await database.exec('RESET ROLE');
  }),
);

test('FR-001: one version per (case, version) and one version per intent', () =>
  withDatabase(async (database) => {
  await database.exec(noteInsert(1, '70000000-0000-0000-0000-000000000c01'));

  await assert.rejects(
    database.exec(noteInsert(1, '70000000-0000-0000-0000-000000000c02')),
    /counseling_case_note_versions_version_key/,
  );
  await assert.rejects(
    database.exec(noteInsert(2, '70000000-0000-0000-0000-000000000c01', "(SELECT id FROM counseling_case_note_versions WHERE version = 1)")),
    /counseling_case_note_versions_intent_key/,
  );
  }),
);

test('FR-001: an amendment may link only to a version of the same tenant', () =>
  withDatabase(async (database) => {
  await database.exec(noteInsert(1, '70000000-0000-0000-0000-000000000c01'));
  await database.exec(`
    INSERT INTO tenants (id) VALUES ('10000000-0000-0000-0000-000000000c09');
  `);
  await assert.rejects(
    database.exec(`
      INSERT INTO counseling_case_note_versions (tenant_id, organization_id, case_id,
        version, prev_version_id, author_principal_id, body_encrypted, intent_id, request_digest)
      VALUES ('10000000-0000-0000-0000-000000000c09', '${SCHOOL_A}', '${CASE_A}', 2,
        (SELECT id FROM counseling_case_note_versions WHERE version = 1),
        '${PROFESSIONAL}', 'x', '70000000-0000-0000-0000-000000000c03', '${DIGEST}');
    `),
    /violates foreign key/,
  );
  }),
);

test('FR-007: a case cannot be linked to an assignment in another school', () =>
  withDatabase(async (database) => {
  await assert.rejects(
    database.exec(`
      INSERT INTO counseling_case_assignments (tenant_id, organization_id, case_id,
        professional_principal_id, assigned_by)
      VALUES ('${TENANT}', '${SCHOOL_B}', '${CASE_A}', '${OTHER_PROFESSIONAL}', '${PROFESSIONAL}');
    `),
    /violates foreign key/,
  );
  }),
);

test('FR-007: one open assignment per (case, professional); a closed interval may be reopened', () =>
  withDatabase(async (database) => {
  await assert.rejects(
    database.exec(`
      INSERT INTO counseling_case_assignments (tenant_id, organization_id, case_id,
        professional_principal_id, assigned_by)
      VALUES ('${TENANT}', '${SCHOOL_A}', '${CASE_A}', '${PROFESSIONAL}', '${PROFESSIONAL}');
    `),
    /counseling_case_assignments_open_key/,
  );
  await database.exec(`
    UPDATE counseling_case_assignments SET effective_to = now() + interval '1 second'
    WHERE professional_principal_id = '${PROFESSIONAL}';
  `);
  await database.exec(`
    INSERT INTO counseling_case_assignments (tenant_id, organization_id, case_id,
      professional_principal_id, assigned_by)
    VALUES ('${TENANT}', '${SCHOOL_A}', '${CASE_A}', '${PROFESSIONAL}', '${PROFESSIONAL}');
  `);
  }),
);

test('FR-007: row level security is enabled and client roles are denied every counseling partition', () =>
  withDatabase(async (database) => {
  const tables = [
    'counseling_referrals',
    'counseling_cases',
    'counseling_case_assignments',
    'counseling_case_note_versions',
  ];
  for (const table of tables) {
    const { rows } = await database.query(
      `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.${table}'::regclass`,
    );
    assert.equal(rows[0].relrowsecurity, true, `${table} RLS`);
    for (const role of ['anon', 'authenticated']) {
      await database.exec(`SET ROLE ${role}`);
      await assert.rejects(
        database.query(`SELECT count(*) FROM ${table}`),
        /permission denied/,
        `${role} read of ${table}`,
      );
      await database.exec('RESET ROLE');
    }
  }
  }),
);
