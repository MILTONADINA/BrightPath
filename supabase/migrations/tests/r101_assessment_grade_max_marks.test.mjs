import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const migrationName =
  '20260814233500_enforce_assessment_grade_max_marks.sql';

const TENANT = '10000000-0000-0000-0000-000000000401';
const ASSESSMENT = '20000000-0000-0000-0000-000000000401';

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE TABLE assessments (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      max_marks integer NOT NULL DEFAULT 100
    );
    CREATE TABLE grades (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      assessment_id uuid NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      marks_obtained numeric(6, 2) NOT NULL,
      max_marks integer NOT NULL,
      deleted_at timestamptz
    );
    INSERT INTO assessments (id, tenant_id, max_marks)
    VALUES ('${ASSESSMENT}', '${TENANT}', 100);
  `);
  const sql = await readFile(join(migrationsDirectory, migrationName), 'utf8');
  await database.exec(sql);
  await database.exec(sql);
  return { database, sql };
}

async function persistedState(database) {
  const assessment = await database.query(`
    SELECT max_marks FROM assessments
    WHERE id = '${ASSESSMENT}' AND tenant_id = '${TENANT}'
  `);
  const grades = await database.query(`
    SELECT marks_obtained, max_marks, deleted_at IS NULL AS live
    FROM grades
    WHERE assessment_id = '${ASSESSMENT}' AND tenant_id = '${TENANT}'
    ORDER BY marks_obtained
  `);
  return {
    assessmentMax: assessment.rows[0].max_marks,
    grades: grades.rows,
  };
}

test('#R101 grade writes lock the parent and reject marks above its cap', async () => {
  const { database, sql } = await setupDatabase();
  try {
    assert.match(sql, /FOR SHARE/i);
    assert.match(sql, /BEFORE INSERT OR UPDATE OF[\s\S]*ON public\.grades/i);

    await assert.rejects(
      database.exec(`
        INSERT INTO grades
          (tenant_id, assessment_id, marks_obtained, max_marks)
        VALUES ('${TENANT}', '${ASSESSMENT}', 120, 999)
      `),
      /Grade marks 120\.00 exceed assessment maximum 100/,
    );

    assert.deepEqual(await persistedState(database), {
      assessmentMax: 100,
      grades: [],
    });
  } finally {
    await database.close();
  }
});

test('#R101 a cap reduction cannot cross a persisted live grade', async () => {
  const { database } = await setupDatabase();
  try {
    await database.exec(`
      INSERT INTO grades
        (tenant_id, assessment_id, marks_obtained, max_marks)
      VALUES ('${TENANT}', '${ASSESSMENT}', 80, 999)
    `);
    await assert.rejects(
      database.exec(`
        UPDATE assessments SET max_marks = 50
        WHERE id = '${ASSESSMENT}' AND tenant_id = '${TENANT}'
      `),
      /Assessment maximum 50 is below an existing grade/,
    );

    assert.deepEqual(await persistedState(database), {
      assessmentMax: 100,
      grades: [{ marks_obtained: '80.00', max_marks: 100, live: true }],
    });
  } finally {
    await database.close();
  }
});

test('#R101 ordinary lower-then-grade persists the new server divisor', async () => {
  const { database } = await setupDatabase();
  try {
    await database.exec(`
      UPDATE assessments SET max_marks = 50
      WHERE id = '${ASSESSMENT}' AND tenant_id = '${TENANT}';
      INSERT INTO grades
        (tenant_id, assessment_id, marks_obtained, max_marks)
      VALUES ('${TENANT}', '${ASSESSMENT}', 40, 999);
    `);

    assert.deepEqual(await persistedState(database), {
      assessmentMax: 50,
      grades: [{ marks_obtained: '40.00', max_marks: 50, live: true }],
    });
  } finally {
    await database.close();
  }
});

test('#R101 tombstoned history does not block a legitimate cap reduction', async () => {
  const { database } = await setupDatabase();
  try {
    await database.exec(`
      INSERT INTO grades
        (tenant_id, assessment_id, marks_obtained, max_marks, deleted_at)
      VALUES ('${TENANT}', '${ASSESSMENT}', 80, 100, now());
      UPDATE assessments SET max_marks = 50
      WHERE id = '${ASSESSMENT}' AND tenant_id = '${TENANT}';
    `);

    assert.deepEqual(await persistedState(database), {
      assessmentMax: 50,
      grades: [{ marks_obtained: '80.00', max_marks: 100, live: false }],
    });
    await assert.rejects(
      database.exec(`
        UPDATE grades SET deleted_at = NULL
        WHERE assessment_id = '${ASSESSMENT}' AND tenant_id = '${TENANT}'
      `),
      /Grade marks 80\.00 exceed assessment maximum 50/,
    );
    assert.equal((await persistedState(database)).grades[0].live, false);
  } finally {
    await database.close();
  }
});
