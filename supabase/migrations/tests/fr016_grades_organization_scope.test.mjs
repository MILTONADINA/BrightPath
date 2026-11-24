import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-016 (INV-TENANCY-001, ADR-006): the expand migration that gives grade
 * rows a school leaf. Exercises the real file against the real relation
 * (grades.class_section_id -> class_sections.class_id -> classes.organization_id).
 */

const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const migrationName = '20261123190000_01_grades_organization_scope.sql';

const T1 = '10000000-0000-0000-0000-000000000601';
const T2 = '10000000-0000-0000-0000-000000000602';
const ORG_A = '20000000-0000-0000-0000-000000000601';
const ORG_OTHER_TENANT = '20000000-0000-0000-0000-000000000602';
const CLASS_A = '30000000-0000-0000-0000-000000000601';
const SECTION_A = '40000000-0000-0000-0000-000000000601';
const SECTION_NO_CLASS = '40000000-0000-0000-0000-000000000602';
const ASSESSMENT_WITH_ORG = '60000000-0000-0000-0000-000000000601';
const ASSESSMENT_WITHOUT_ORG = '60000000-0000-0000-0000-000000000602';
const GRADE_BACKFILLED = '50000000-0000-0000-0000-000000000601';
const GRADE_FROM_ASSESSMENT = '50000000-0000-0000-0000-000000000602';
const GRADE_UNRESOLVED = '50000000-0000-0000-0000-000000000603';
// Legacy cross-tenant links: a T1 section whose class belongs to T2, and a T1
// grade pointing at a T2 assessment. Neither may lend T2's school to a T1 row.
const CLASS_OTHER_TENANT = '30000000-0000-0000-0000-000000000602';
const SECTION_FOREIGN_CLASS = '40000000-0000-0000-0000-000000000603';
const ASSESSMENT_OTHER_TENANT = '60000000-0000-0000-0000-000000000603';
const GRADE_FOREIGN_CLASS = '50000000-0000-0000-0000-000000000604';
const GRADE_FOREIGN_ASSESSMENT = '50000000-0000-0000-0000-000000000605';
const SECTION_OTHER_TENANT = '40000000-0000-0000-0000-000000000604';
const GRADE_FOREIGN_SECTION = '50000000-0000-0000-0000-000000000606';

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE TABLE organizations (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL
    );
    CREATE UNIQUE INDEX organizations_id_tenant_key
      ON organizations (id, tenant_id);
    CREATE TABLE classes (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL
    );
    CREATE TABLE assessments (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid
    );
    CREATE TABLE class_sections (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      class_id uuid REFERENCES classes(id)
    );
    CREATE TABLE grades (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      class_section_id uuid NOT NULL REFERENCES class_sections(id),
      assessment_id uuid NOT NULL REFERENCES assessments(id),
      marks_obtained numeric(6, 2) NOT NULL DEFAULT 0
    );

    INSERT INTO organizations (id, tenant_id)
    VALUES ('${ORG_A}', '${T1}'), ('${ORG_OTHER_TENANT}', '${T2}');
    INSERT INTO classes (id, tenant_id, organization_id)
    VALUES ('${CLASS_A}', '${T1}', '${ORG_A}'),
           ('${CLASS_OTHER_TENANT}', '${T2}', '${ORG_OTHER_TENANT}');
    INSERT INTO assessments (id, tenant_id, organization_id)
    VALUES ('${ASSESSMENT_WITH_ORG}', '${T1}', '${ORG_A}'),
           ('${ASSESSMENT_WITHOUT_ORG}', '${T1}', NULL),
           ('${ASSESSMENT_OTHER_TENANT}', '${T2}', '${ORG_OTHER_TENANT}');
    INSERT INTO class_sections (id, tenant_id, class_id)
    VALUES ('${SECTION_A}', '${T1}', '${CLASS_A}'),
           ('${SECTION_NO_CLASS}', '${T1}', NULL),
           ('${SECTION_FOREIGN_CLASS}', '${T1}', '${CLASS_OTHER_TENANT}'),
           ('${SECTION_OTHER_TENANT}', '${T2}', '${CLASS_OTHER_TENANT}');
    INSERT INTO grades (id, tenant_id, class_section_id, assessment_id)
    VALUES ('${GRADE_BACKFILLED}', '${T1}', '${SECTION_A}', '${ASSESSMENT_WITHOUT_ORG}'),
           ('${GRADE_FROM_ASSESSMENT}', '${T1}', '${SECTION_NO_CLASS}', '${ASSESSMENT_WITH_ORG}'),
           ('${GRADE_UNRESOLVED}', '${T1}', '${SECTION_NO_CLASS}', '${ASSESSMENT_WITHOUT_ORG}'),
           ('${GRADE_FOREIGN_CLASS}', '${T1}', '${SECTION_FOREIGN_CLASS}', '${ASSESSMENT_WITHOUT_ORG}'),
           ('${GRADE_FOREIGN_ASSESSMENT}', '${T1}', '${SECTION_NO_CLASS}', '${ASSESSMENT_OTHER_TENANT}'),
           ('${GRADE_FOREIGN_SECTION}', '${T1}', '${SECTION_OTHER_TENANT}', '${ASSESSMENT_WITHOUT_ORG}');
  `);
  const sql = await readFile(join(migrationsDirectory, migrationName), 'utf8');
  await database.exec(sql);
  return { database, sql };
}

test('FR-016 expand adds grades.organization_id and backfills from the owning class', async () => {
  const { database } = await setupDatabase();

  const rows = await database.query(`
    SELECT id, organization_id
    FROM grades
    ORDER BY id
  `);
  const byId = new Map(rows.rows.map((row) => [row.id, row.organization_id]));
  assert.equal(byId.get(GRADE_BACKFILLED), ORG_A);
  // A section without a parent class inherits its assessment's leaf.
  assert.equal(byId.get(GRADE_FROM_ASSESSMENT), ORG_A);
  // Neither relation resolves a leaf: NULL, never a wildcard.
  assert.equal(byId.get(GRADE_UNRESOLVED), null);
  // A class or assessment from another tenant never lends its school.
  assert.equal(byId.get(GRADE_FOREIGN_CLASS), null);
  assert.equal(byId.get(GRADE_FOREIGN_ASSESSMENT), null);
  assert.equal(byId.get(GRADE_FOREIGN_SECTION), null);

  const scope = await database.query(`
    SELECT indexname FROM pg_indexes
    WHERE tablename = 'grades' AND indexname = 'idx_grades_tenant_organization'
  `);
  assert.equal(scope.rows.length, 1);
  await database.close();
});

test('FR-016 the school leaf must belong to the same tenant as the grade row', async () => {
  const { database } = await setupDatabase();

  await assert.rejects(
    database.exec(`
      INSERT INTO grades (tenant_id, class_section_id, assessment_id, organization_id)
      VALUES ('${T1}', '${SECTION_A}', '${ASSESSMENT_WITHOUT_ORG}', '${ORG_OTHER_TENANT}')
    `),
    /foreign key constraint/i,
  );

  await database.exec(`
    UPDATE grades SET organization_id = '${ORG_A}'
    WHERE id = '${GRADE_UNRESOLVED}'
  `);
  const updated = await database.query(
    `SELECT organization_id FROM grades WHERE id = '${GRADE_UNRESOLVED}'`,
  );
  assert.equal(updated.rows[0].organization_id, ORG_A);
  await database.close();
});
