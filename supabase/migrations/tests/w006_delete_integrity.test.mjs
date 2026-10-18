import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20260816120000_w006_race_proof_delete_guards.sql';

const T = '10000000-0000-4000-8000-000000000006';
const A = '20000000-0000-4000-8000-000000000006';
const L = '30000000-0000-4000-8000-000000000006';
const U = '40000000-0000-4000-8000-000000000006';
const S = '50000000-0000-4000-8000-000000000006';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE alumni (id uuid PRIMARY KEY);
    CREATE TABLE alumni_contributions (
      id text PRIMARY KEY, alumni_id uuid NOT NULL,
      CONSTRAINT alumni_contributions_alumni_id_fkey
        FOREIGN KEY (alumni_id) REFERENCES alumni(id) ON DELETE CASCADE
    );
    CREATE TABLE lms_assignments (id uuid PRIMARY KEY);
    CREATE TABLE assignment_submissions (
      id text PRIMARY KEY, assignment_id uuid NOT NULL,
      CONSTRAINT assignment_submissions_assignment_id_fkey
        FOREIGN KEY (assignment_id) REFERENCES lms_assignments(id) ON DELETE CASCADE
    );
    CREATE TABLE competency_units (
      id uuid PRIMARY KEY, tenant_id uuid NOT NULL, total_hours int NOT NULL
    );
    CREATE TABLE competency_assessments (
      id text PRIMARY KEY, unit_id uuid NOT NULL,
      CONSTRAINT competency_assessments_unit_id_fkey
        FOREIGN KEY (unit_id) REFERENCES competency_units(id) ON DELETE CASCADE
    );
    CREATE TABLE staff (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
    CREATE TABLE tvet_unit_instructor_assignments (
      id text PRIMARY KEY, tenant_id uuid NOT NULL,
      competency_unit_id uuid NOT NULL, instructor_id uuid NOT NULL
    );
  `);
  const sql = await readFile(join(migrations, migrationName), 'utf8');
  await db.exec(sql);
  return { db, sql };
}

test('W006 restricts deletion of parents with committed financial or academic work', async () => {
  const { db, sql } = await setup();
  try {
    await db.exec(`
      INSERT INTO alumni VALUES ('${A}');
      INSERT INTO alumni_contributions VALUES ('donation_tagged_w006', '${A}');
      INSERT INTO lms_assignments VALUES ('${L}');
      INSERT INTO assignment_submissions VALUES ('draft_text_tagged_w006', '${L}');
      INSERT INTO competency_units VALUES ('${U}', '${T}', 40);
      INSERT INTO competency_assessments VALUES ('grade_tagged_w006', '${U}');
    `);

    for (const statement of [
      `DELETE FROM alumni WHERE id = '${A}'`,
      `DELETE FROM lms_assignments WHERE id = '${L}'`,
      `DELETE FROM competency_units WHERE id = '${U}'`,
    ]) {
      await assert.rejects(db.exec(statement), (error) => error.code === '23503');
    }

    const retained = await db.query(`
      SELECT id FROM alumni_contributions
      UNION ALL SELECT id FROM assignment_submissions
      UNION ALL SELECT id FROM competency_assessments
      ORDER BY id
    `);
    assert.equal(retained.rows.length, 3);
    assert.deepEqual(retained.rows.map((row) => row.id), [
      'donation_tagged_w006',
      'draft_text_tagged_w006',
      'grade_tagged_w006',
    ]);

    // Migration is replay-safe, and child-free parents remain deletable.
    await db.exec(sql);
    await db.exec(`
      DELETE FROM alumni_contributions;
      DELETE FROM assignment_submissions;
      DELETE FROM competency_assessments;
      DELETE FROM alumni WHERE id = '${A}';
      DELETE FROM lms_assignments WHERE id = '${L}';
      DELETE FROM competency_units WHERE id = '${U}';
    `);
    const parents = await db.query(`
      SELECT (SELECT count(*) FROM alumni) AS alumni,
             (SELECT count(*) FROM lms_assignments) AS assignments,
             (SELECT count(*) FROM competency_units) AS units
    `);
    assert.deepEqual(parents.rows[0], {
      alumni: 0,
      assignments: 0,
      units: 0,
    });
  } finally {
    await db.close();
  }
});

test('W006 removes TVET workload orphans and enforces both assignment relations', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE alumni (id uuid PRIMARY KEY);
      CREATE TABLE alumni_contributions (id text PRIMARY KEY, alumni_id uuid NOT NULL,
        CONSTRAINT alumni_contributions_alumni_id_fkey FOREIGN KEY (alumni_id) REFERENCES alumni(id) ON DELETE CASCADE);
      CREATE TABLE lms_assignments (id uuid PRIMARY KEY);
      CREATE TABLE assignment_submissions (id text PRIMARY KEY, assignment_id uuid NOT NULL,
        CONSTRAINT assignment_submissions_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES lms_assignments(id) ON DELETE CASCADE);
      CREATE TABLE competency_units (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, total_hours int NOT NULL);
      CREATE TABLE competency_assessments (id text PRIMARY KEY, unit_id uuid NOT NULL,
        CONSTRAINT competency_assessments_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES competency_units(id) ON DELETE CASCADE);
      CREATE TABLE staff (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
      CREATE TABLE tvet_unit_instructor_assignments (
        id text PRIMARY KEY, tenant_id uuid NOT NULL,
        competency_unit_id uuid NOT NULL, instructor_id uuid NOT NULL
      );
      INSERT INTO competency_units VALUES ('${U}', '${T}', 40);
      INSERT INTO staff VALUES ('${S}', '${T}');
      INSERT INTO tvet_unit_instructor_assignments VALUES
        ('valid_tagged_w006', '${T}', '${U}', '${S}'),
        ('orphan_tagged_w006', '${T}', '60000000-0000-4000-8000-000000000006', '${S}');
    `);
    await db.exec(
      await readFile(join(migrations, migrationName), 'utf8'),
    );

    const assignments = await db.query(
      'SELECT id FROM tvet_unit_instructor_assignments ORDER BY id',
    );
    assert.equal(assignments.rows.length, 1);
    assert.equal(assignments.rows[0].id, 'valid_tagged_w006');

    await assert.rejects(
      db.exec(`DELETE FROM staff WHERE id = '${S}'`),
      (error) => error.code === '23503',
    );
    await db.exec(`DELETE FROM competency_units WHERE id = '${U}'`);
    const afterUnitDelete = await db.query(
      'SELECT id FROM tvet_unit_instructor_assignments',
    );
    assert.equal(afterUnitDelete.rows.length, 0);
    const preservedStaff = await db.query('SELECT id::text FROM staff');
    assert.equal(preservedStaff.rows.length, 1);
    assert.equal(preservedStaff.rows[0].id, S);
  } finally {
    await db.close();
  }
});
