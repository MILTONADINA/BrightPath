import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// Feature 96 FR-006 (BP-BLUEPRINT-0472-001, BP-LEARNER-ONBOARD-BATCH-001): the
// roster batch records minimum learner data only, and the LB-08 legal matrix
// does not require date of birth or sex. The columns must therefore be able to
// hold "not recorded" without inventing a value.
const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261123210000_students_minimum_learner_data.sql';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE students (
      id text PRIMARY KEY,
      tenant_id text NOT NULL,
      organization_id text NOT NULL,
      admission_number varchar(100) NOT NULL,
      first_name varchar(100) NOT NULL,
      last_name varchar(100) NOT NULL,
      date_of_birth date NOT NULL,
      gender varchar(20) NOT NULL
    );
  `);
  // A row written under the old constraint, to prove the relaxation rewrites
  // no recorded value.
  await db.exec(`
    INSERT INTO students VALUES
      ('row-before', 'tenant-a', 'school-a', 'LN-1', 'Amina', 'Okafor', '2015-03-15', 'female');
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  return db;
}

test('BP-LEARNER-ONBOARD-BATCH-001 FR-006 students.date_of_birth and gender accept "not recorded"', async () => {
  const db = await setup();
  try {
    const columns = await db.query(`
      SELECT column_name, is_nullable
        FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'students'
         AND column_name IN ('date_of_birth', 'gender')
       ORDER BY column_name
    `);
    assert.deepEqual(
      columns.rows.map((row) => [row.column_name, row.is_nullable]),
      [
        ['date_of_birth', 'YES'],
        ['gender', 'YES'],
      ],
    );
  } finally {
    await db.close();
  }
});

test('BP-LEARNER-ONBOARD-BATCH-001 FR-006 a new learner is stored without date of birth or sex', async () => {
  const db = await setup();
  try {
    await db.exec(`
      INSERT INTO students VALUES
        ('row-minimum', 'tenant-a', 'school-a', 'LN-2', 'Brian', 'Mwangi', NULL, NULL);
    `);
    const rows = await db.query(`
      SELECT date_of_birth, gender FROM students WHERE id = 'row-minimum'
    `);
    assert.equal(rows.rows.length, 1);
    assert.equal(rows.rows[0].date_of_birth, null);
    assert.equal(rows.rows[0].gender, null);
  } finally {
    await db.close();
  }
});

test('BP-LEARNER-ONBOARD-BATCH-001 FR-006 a recorded date of birth and sex are kept, and the migration rewrites no row', async () => {
  const db = await setup();
  try {
    await db.exec(`
      INSERT INTO students VALUES
        ('row-full', 'tenant-a', 'school-a', 'LN-3', 'Cynthia', 'Adeyemi', '2014-05-02', 'female');
    `);
    const rows = await db.query(`
      SELECT id, date_of_birth::text AS date_of_birth, gender
        FROM students
       ORDER BY id
    `);
    assert.deepEqual(
      rows.rows.map((row) => [row.id, row.date_of_birth, row.gender]),
      [
        ['row-before', '2015-03-15', 'female'],
        ['row-full', '2014-05-02', 'female'],
      ],
    );
  } finally {
    await db.close();
  }
});
