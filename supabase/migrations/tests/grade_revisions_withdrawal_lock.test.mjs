import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-GRADE-WITHDRAW-001: a withdrawn grade may return only through an approved
// revision. The grades_withdrawal_lock_guard trigger (20261107120000) enforces
// this for every write path, including sync revival. MIGRATIONS_DIR lets a
// mutation run point at a copy of the migrations with the trigger removed.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const migrationName = '20261107120000_grade_revisions_append_only.sql';
const REFUSAL = /a withdrawn grade can only return through an approved grade revision/;

const TENANT = '10000000-0000-0000-0000-000000000701';
const STUDENT = '20000000-0000-0000-0000-000000000701';
const SUBJECT = '30000000-0000-0000-0000-000000000701';
const ASSESSMENT = '40000000-0000-0000-0000-000000000701';
const TERM = '50000000-0000-0000-0000-000000000701';
const WITHDRAWN = '60000000-0000-0000-0000-000000000701';
const TOMBSTONE = '60000000-0000-0000-0000-000000000702';
const APPROVER = '70000000-0000-0000-0000-000000000701';
const REQUESTER = '70000000-0000-0000-0000-000000000702';
const REVISION = '71000000-0000-0000-0000-000000000701';

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE users (id uuid PRIMARY KEY);
    CREATE TABLE grades (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id),
      student_id uuid NOT NULL,
      subject_id uuid NOT NULL,
      assessment_id uuid NOT NULL,
      term_id uuid NOT NULL,
      marks_obtained numeric(6, 2) NOT NULL,
      max_marks integer NOT NULL,
      letter_grade varchar(5),
      remarks text,
      verified_by uuid,
      verified_at timestamptz,
      deleted_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT grades_natural_key UNIQUE (student_id, subject_id, assessment_id, term_id)
    );
    INSERT INTO tenants (id) VALUES ('${TENANT}');
    INSERT INTO users (id) VALUES ('${APPROVER}'), ('${REQUESTER}');
    INSERT INTO grades (id, tenant_id, student_id, subject_id, assessment_id, term_id,
                        marks_obtained, max_marks, letter_grade, verified_by, verified_at)
    VALUES ('${WITHDRAWN}', '${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}', '${TERM}',
            70, 100, 'B', '${APPROVER}', now());
  `);
  const sql = await readFile(join(migrationsDirectory, migrationName), 'utf8');
  await database.exec(sql);
  // Apply the approved WITHDRAW the way the service does: an APPROVED ledger row
  // first (the grade-withdrawal guard requires it), then the grade is soft-deleted
  // and marked withdrawn in one statement.
  await database.exec(`
    INSERT INTO grade_revisions (id, tenant_id, grade_id, action, prior_marks_obtained,
      prior_max_marks, reason, client_key, requested_by)
    VALUES ('${REVISION}', '${TENANT}', '${WITHDRAWN}', 'WITHDRAW', 70, 100,
      'transcription error', '90000000-0000-0000-0000-000000000901', '${REQUESTER}');
    UPDATE grade_revisions SET status = 'APPROVED', decided_by = '${APPROVER}', decided_at = now()
    WHERE id = '${REVISION}';
    UPDATE grades SET deleted_at = now(), withdrawn_at = now() WHERE id = '${WITHDRAWN}';
  `);
  return database;
}

async function grade(database, id) {
  const result = await database.query(
    `SELECT marks_obtained::text AS marks, deleted_at IS NULL AS live, withdrawn_at IS NULL AS not_withdrawn
     FROM grades WHERE id = '${id}'`,
  );
  return result.rows[0];
}

test('withdrawal lock: a plain UPDATE cannot clear a withdrawn grade', async () => {
  const database = await setupDatabase();
  try {
    await assert.rejects(
      database.exec(`
        UPDATE grades SET deleted_at = NULL, withdrawn_at = NULL
        WHERE id = '${WITHDRAWN}'
      `),
      REFUSAL,
    );
    assert.deepEqual(await grade(database, WITHDRAWN), {
      marks: '70.00',
      live: false,
      not_withdrawn: false,
    });
  } finally {
    await database.close();
  }
});

test('withdrawal lock: a plain UPDATE cannot change a withdrawn grade value', async () => {
  const database = await setupDatabase();
  try {
    await assert.rejects(
      database.exec(`UPDATE grades SET marks_obtained = 99 WHERE id = '${WITHDRAWN}'`),
      REFUSAL,
    );
    assert.equal((await grade(database, WITHDRAWN)).marks, '70.00');
  } finally {
    await database.close();
  }
});

test('withdrawal lock: the Prisma upsert shape cannot clear a withdrawal', async () => {
  const database = await setupDatabase();
  try {
    // Prisma upsert on the natural key emits INSERT ... ON CONFLICT DO UPDATE.
    // The conflict branch is an UPDATE, so the same trigger must refuse it.
    await assert.rejects(
      database.exec(`
        INSERT INTO grades (id, tenant_id, student_id, subject_id, assessment_id, term_id,
                            marks_obtained, max_marks, letter_grade)
        VALUES ('80000000-0000-0000-0000-000000000701', '${TENANT}', '${STUDENT}', '${SUBJECT}',
                '${ASSESSMENT}', '${TERM}', 10, 100, 'E')
        ON CONFLICT (student_id, subject_id, assessment_id, term_id) DO UPDATE SET
          marks_obtained = EXCLUDED.marks_obtained,
          letter_grade = EXCLUDED.letter_grade,
          deleted_at = NULL,
          withdrawn_at = NULL,
          updated_at = now()
      `),
      REFUSAL,
    );
    assert.deepEqual(await grade(database, WITHDRAWN), {
      marks: '70.00',
      live: false,
      not_withdrawn: false,
    });
  } finally {
    await database.close();
  }
});

test('withdrawal lock control: an ordinary soft-deleted tombstone still restores', async () => {
  const database = await setupDatabase();
  try {
    // GDPR-style soft delete: deleted_at set, withdrawn_at NULL. The lock must not
    // hold these rows, so the existing revival path keeps working.
    await database.exec(`
      INSERT INTO grades (id, tenant_id, student_id, subject_id, assessment_id, term_id,
                          marks_obtained, max_marks, deleted_at)
      VALUES ('${TOMBSTONE}', '${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}',
              '90000000-0000-0000-0000-000000000701', 55, 100, now());
    `);
    await database.exec(
      `UPDATE grades SET deleted_at = NULL WHERE id = '${TOMBSTONE}'`,
    );
    assert.deepEqual(await grade(database, TOMBSTONE), {
      marks: '55.00',
      live: true,
      not_withdrawn: true,
    });
  } finally {
    await database.close();
  }
});
