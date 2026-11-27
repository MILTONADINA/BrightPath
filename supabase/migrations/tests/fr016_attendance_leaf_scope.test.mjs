import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-016 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): the expand migration that
 * gives the legacy attendance tables a school leaf. Exercises the real file
 * against the real relations (attendance_records.class_id -> classes,
 * attendance_entries.attendance_record_id -> attendance_records,
 * attendance.class_id -> classes).
 */

const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const migrationName = '20261126130000_feature01_fr016_attendance_leaf_scope.sql';

const T1 = '10000000-0000-0000-0000-000000000701';
const T2 = '10000000-0000-0000-0000-000000000702';
const ORG_A = '20000000-0000-0000-0000-000000000701';
const ORG_B = '20000000-0000-0000-0000-000000000703';
const ORG_OTHER_TENANT = '20000000-0000-0000-0000-000000000702';
const CLASS_A = '30000000-0000-0000-0000-000000000701';
const CLASS_B = '30000000-0000-0000-0000-000000000703';
const CLASS_OTHER_TENANT = '30000000-0000-0000-0000-000000000702';
const REC_A = '40000000-0000-0000-0000-000000000701';
const REC_B = '40000000-0000-0000-0000-000000000703';
const REC_FOREIGN_CLASS = '40000000-0000-0000-0000-000000000702';
const REC_OTHER_TENANT = '40000000-0000-0000-0000-000000000704';
const ENT_A = '50000000-0000-0000-0000-000000000701';
const ENT_B = '50000000-0000-0000-0000-000000000703';
const ENT_UNRESOLVED_RECORD = '50000000-0000-0000-0000-000000000702';
const ENT_FOREIGN_RECORD = '50000000-0000-0000-0000-000000000704';
const ATT_A = '60000000-0000-0000-0000-000000000701';
const ATT_NO_CLASS = '60000000-0000-0000-0000-000000000702';
const ATT_FOREIGN_CLASS = '60000000-0000-0000-0000-000000000703';

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE TABLE organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
    CREATE UNIQUE INDEX organizations_id_tenant_key
      ON organizations (id, tenant_id);
    CREATE TABLE classes (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL
    );
    CREATE TABLE attendance_records (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      class_id uuid NOT NULL REFERENCES classes(id)
    );
    CREATE TABLE attendance_entries (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      attendance_record_id uuid NOT NULL REFERENCES attendance_records(id)
    );
    CREATE TABLE attendance (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      class_id uuid REFERENCES classes(id)
    );

    INSERT INTO organizations (id, tenant_id)
    VALUES ('${ORG_A}', '${T1}'), ('${ORG_B}', '${T1}'),
           ('${ORG_OTHER_TENANT}', '${T2}');
    INSERT INTO classes (id, tenant_id, organization_id)
    VALUES ('${CLASS_A}', '${T1}', '${ORG_A}'),
           ('${CLASS_B}', '${T1}', '${ORG_B}'),
           ('${CLASS_OTHER_TENANT}', '${T2}', '${ORG_OTHER_TENANT}');
    INSERT INTO attendance_records (id, tenant_id, class_id)
    VALUES ('${REC_A}', '${T1}', '${CLASS_A}'),
           ('${REC_B}', '${T1}', '${CLASS_B}'),
           ('${REC_FOREIGN_CLASS}', '${T1}', '${CLASS_OTHER_TENANT}'),
           ('${REC_OTHER_TENANT}', '${T2}', '${CLASS_OTHER_TENANT}');
    INSERT INTO attendance_entries (id, tenant_id, attendance_record_id)
    VALUES ('${ENT_A}', '${T1}', '${REC_A}'),
           ('${ENT_B}', '${T1}', '${REC_B}'),
           ('${ENT_UNRESOLVED_RECORD}', '${T1}', '${REC_FOREIGN_CLASS}'),
           ('${ENT_FOREIGN_RECORD}', '${T1}', '${REC_OTHER_TENANT}');
    INSERT INTO attendance (id, tenant_id, class_id)
    VALUES ('${ATT_A}', '${T1}', '${CLASS_A}'),
           ('${ATT_NO_CLASS}', '${T1}', NULL),
           ('${ATT_FOREIGN_CLASS}', '${T1}', '${CLASS_OTHER_TENANT}');
    ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
    ALTER TABLE attendance_entries ENABLE ROW LEVEL SECURITY;
    ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
  `);
  const sql = await readFile(join(migrationsDirectory, migrationName), 'utf8');
  await database.exec(sql);
  return database;
}

async function leaves(database, table) {
  const rows = await database.query(
    `SELECT id, organization_id FROM ${table} ORDER BY id`,
  );
  return new Map(rows.rows.map((row) => [row.id, row.organization_id]));
}

test('FR-016 INV-TENANCY-001 attendance leaf backfill: each row takes its owning school; ambiguous rows stay NULL', async () => {
  const database = await setupDatabase();

  const records = await leaves(database, 'attendance_records');
  assert.equal(records.get(REC_A), ORG_A);
  assert.equal(records.get(REC_B), ORG_B);
  // A class from another tenant never lends its school.
  assert.equal(records.get(REC_FOREIGN_CLASS), null);
  assert.equal(records.get(REC_OTHER_TENANT), ORG_OTHER_TENANT);

  const entries = await leaves(database, 'attendance_entries');
  assert.equal(entries.get(ENT_A), ORG_A);
  // Sibling school in the same tenant keeps its own leaf.
  assert.equal(entries.get(ENT_B), ORG_B);
  // Parent register unresolved, or parent in another tenant: NULL.
  assert.equal(entries.get(ENT_UNRESOLVED_RECORD), null);
  assert.equal(entries.get(ENT_FOREIGN_RECORD), null);

  const legacy = await leaves(database, 'attendance');
  assert.equal(legacy.get(ATT_A), ORG_A);
  assert.equal(legacy.get(ATT_NO_CLASS), null);
  assert.equal(legacy.get(ATT_FOREIGN_CLASS), null);

  for (const table of ['attendance_records', 'attendance_entries', 'attendance']) {
    const index = await database.query(
      `SELECT indexdef FROM pg_indexes
        WHERE tablename = $1 AND indexname = $2`,
      [table, `idx_${table}_tenant_organization`],
    );
    assert.equal(index.rows.length, 1, table);
    assert.match(index.rows[0].indexdef, /\(tenant_id, organization_id\)/);
    const rls = await database.query(
      'SELECT relrowsecurity FROM pg_class WHERE relname = $1',
      [table],
    );
    assert.equal(rls.rows[0].relrowsecurity, true, table);
  }
  await database.close();
});

test('FR-016 INV-AUTHZ-022 the attendance leaf must belong to the row tenant', async () => {
  const database = await setupDatabase();
  await assert.rejects(
    database.exec(`
      INSERT INTO attendance_records (tenant_id, class_id, organization_id)
      VALUES ('${T1}', '${CLASS_A}', '${ORG_OTHER_TENANT}')
    `),
    /foreign key constraint/i,
  );
  await assert.rejects(
    database.exec(`
      INSERT INTO attendance_entries (tenant_id, attendance_record_id, organization_id)
      VALUES ('${T1}', '${REC_A}', '${ORG_OTHER_TENANT}')
    `),
    /foreign key constraint/i,
  );
  await assert.rejects(
    database.exec(`
      INSERT INTO attendance (tenant_id, class_id, organization_id)
      VALUES ('${T1}', '${CLASS_A}', '${ORG_OTHER_TENANT}')
    `),
    /foreign key constraint/i,
  );
  await database.close();
});

test('FR-016 the attendance leaf migration is re-runnable', async () => {
  const database = await setupDatabase();
  const sql = await readFile(join(migrationsDirectory, migrationName), 'utf8');
  await database.exec(sql);
  const records = await leaves(database, 'attendance_records');
  assert.equal(records.get(REC_A), ORG_A);
  await database.close();
});
