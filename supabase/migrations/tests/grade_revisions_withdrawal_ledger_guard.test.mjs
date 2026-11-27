import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-GRADE-WITHDRAW-001: grades.withdrawn_at is set only by an APPROVED WITHDRAW
// grade_revisions row for the same grade (20261107120000 lines 104-105 state this).
// 20261107120000 guards only withdrawn rows; this suite proves a service_role write
// that marks a grade withdrawn with no approved ledger row is refused.
// MIGRATIONS_DIR lets a mutation run point at a copy of the migrations with the
// ledger-existence guard neutralised.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const migrations = [
  '20261107120000_grade_revisions_append_only.sql',
  '20261108120000_grade_revisions_truncate_guard.sql',
  '20261108170000_grade_withdrawal_ledger_guard.sql',
  '20261108190000_grade_withdrawal_insert_guard.sql',
];
const REFUSAL = /a grade can only be withdrawn by an approved grade revision/;

const TENANT = '10000000-0000-0000-0000-000000000901';
const STUDENT = '20000000-0000-0000-0000-000000000901';
const SUBJECT = '30000000-0000-0000-0000-000000000901';
const ASSESSMENT = '40000000-0000-0000-0000-000000000901';
const TERM = '50000000-0000-0000-0000-000000000901';
const TERM_INSERTED = '50000000-0000-0000-0000-000000000902';
const DIRECT = '60000000-0000-0000-0000-000000000901';
const OTHER = '60000000-0000-0000-0000-000000000902';
const APPROVED_ELSEWHERE = '60000000-0000-0000-0000-000000000903';
const APPROVER = '80000000-0000-0000-0000-000000000901';
const REQUESTER = '80000000-0000-0000-0000-000000000902';

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    -- Supabase grants ALL on new public tables to service_role by default.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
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
    VALUES ('${DIRECT}', '${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}', '${TERM}',
            70, 100, 'B', '${APPROVER}', now()),
           ('${OTHER}', '${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}', '90000000-0000-0000-0000-000000000901',
            65, 100, 'C', '${APPROVER}', now()),
           ('${APPROVED_ELSEWHERE}', '${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}', '91000000-0000-0000-0000-000000000901',
            55, 100, 'D', '${APPROVER}', now());
  `);
  for (const name of migrations) {
    await database.exec(await readFile(join(migrationsDirectory, name), 'utf8'));
  }
  return database;
}

async function grade(database, id) {
  const result = await database.query(
    `SELECT deleted_at IS NULL AS live, withdrawn_at IS NULL AS not_withdrawn
     FROM grades WHERE id = '${id}'`,
  );
  return result.rows[0];
}

async function ledgerRows(database) {
  const result = await database.query('SELECT count(*)::int AS n FROM grade_revisions');
  return result.rows[0].n;
}

// Insert one WITHDRAW revision for `gradeId` in the given state, as the service does.
async function insertWithdrawRevision(database, id, gradeId, status) {
  await database.exec(`
    INSERT INTO grade_revisions (id, tenant_id, grade_id, action, prior_marks_obtained,
      prior_max_marks, reason, client_key, requested_by)
    VALUES ('${id}', '${TENANT}', '${gradeId}', 'WITHDRAW', 70, 100,
      'wrong student', '${id}', '${REQUESTER}');
  `);
  if (status === 'APPROVED') {
    await database.exec(`
      UPDATE grade_revisions SET status = 'APPROVED', decided_by = '${APPROVER}', decided_at = now()
      WHERE id = '${id}';
    `);
  }
}

test('ledger guard: a service_role write cannot mark a grade withdrawn with no ledger row', async () => {
  const database = await setupDatabase();
  try {
    await database.exec('SET ROLE service_role');
    await assert.rejects(
      database.exec(`UPDATE grades SET deleted_at = now(), withdrawn_at = now() WHERE id = '${DIRECT}'`),
      REFUSAL,
    );
    await database.exec('RESET ROLE');
    assert.deepEqual(await grade(database, DIRECT), { live: true, not_withdrawn: true });
    assert.equal(await ledgerRows(database), 0);
  } finally {
    await database.close();
  }
});

test('ledger guard: a PENDING WITHDRAW revision does not authorise the withdrawal', async () => {
  const database = await setupDatabase();
  try {
    await insertWithdrawRevision(database, '70000000-0000-0000-0000-000000000901', DIRECT, 'PENDING');
    await assert.rejects(
      database.exec(`UPDATE grades SET deleted_at = now(), withdrawn_at = now() WHERE id = '${DIRECT}'`),
      REFUSAL,
    );
    assert.deepEqual(await grade(database, DIRECT), { live: true, not_withdrawn: true });
  } finally {
    await database.close();
  }
});

test('ledger guard: an APPROVED WITHDRAW revision for another grade does not authorise this one', async () => {
  const database = await setupDatabase();
  try {
    await insertWithdrawRevision(database, '70000000-0000-0000-0000-000000000902', APPROVED_ELSEWHERE, 'APPROVED');
    await assert.rejects(
      database.exec(`UPDATE grades SET deleted_at = now(), withdrawn_at = now() WHERE id = '${DIRECT}'`),
      REFUSAL,
    );
    assert.deepEqual(await grade(database, DIRECT), { live: true, not_withdrawn: true });
  } finally {
    await database.close();
  }
});

test('ledger guard: a service_role INSERT cannot create a withdrawn grade with no ledger row', async () => {
  const database = await setupDatabase();
  try {
    await database.exec('SET ROLE service_role');
    await assert.rejects(
      database.exec(`INSERT INTO grades (tenant_id, student_id, subject_id, assessment_id, term_id,
                       marks_obtained, max_marks, letter_grade, deleted_at, withdrawn_at)
                     VALUES ('${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}', '${TERM_INSERTED}',
                       70, 100, 'B', now(), now())`),
      REFUSAL,
    );
    await database.exec('RESET ROLE');
    assert.equal(await ledgerRows(database), 0);
    const inserted = await database.query(
      `SELECT count(*)::int AS n FROM grades WHERE term_id = '${TERM_INSERTED}'`,
    );
    assert.equal(inserted.rows[0].n, 0);
  } finally {
    await database.close();
  }
});

test('ledger guard control: a service_role INSERT of a live grade (withdrawn_at NULL) is still allowed', async () => {
  const database = await setupDatabase();
  try {
    await database.exec('SET ROLE service_role');
    await database.exec(`INSERT INTO grades (tenant_id, student_id, subject_id, assessment_id, term_id,
                           marks_obtained, max_marks, letter_grade)
                         VALUES ('${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}', '${TERM_INSERTED}',
                           70, 100, 'B')`);
    await database.exec('RESET ROLE');
    const inserted = await database.query(
      `SELECT withdrawn_at IS NULL AS not_withdrawn FROM grades WHERE term_id = '${TERM_INSERTED}'`,
    );
    assert.deepEqual(inserted.rows[0], { not_withdrawn: true });
  } finally {
    await database.close();
  }
});

test('ledger guard control: the approved decision sequence (claim, then grade update) still withdraws', async () => {
  const database = await setupDatabase();
  try {
    // Same order as decideGradeRevision: the claim (PENDING -> APPROVED) runs first,
    // inside the same transaction, so the grade update sees the approved row.
    await database.exec('BEGIN');
    await insertWithdrawRevision(database, '70000000-0000-0000-0000-000000000903', DIRECT, 'PENDING');
    await database.exec(`
      UPDATE grade_revisions SET status = 'APPROVED', decided_by = '${APPROVER}', decided_at = now()
      WHERE id = '70000000-0000-0000-0000-000000000903';
      UPDATE grades SET deleted_at = now(), withdrawn_at = now() WHERE id = '${DIRECT}';
    `);
    await database.exec('COMMIT');
    assert.deepEqual(await grade(database, DIRECT), { live: false, not_withdrawn: false });
    assert.equal(await ledgerRows(database), 1);
  } finally {
    await database.close();
  }
});
