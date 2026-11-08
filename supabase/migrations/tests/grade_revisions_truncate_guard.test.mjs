import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-GRADE-WITHDRAW-001 / BP-GRADE-CORRECT-001: the grade_revisions ledger is
// append-only against TRUNCATE too. 20261107120000 guards row UPDATE/DELETE only;
// 20261108120000 revokes TRUNCATE from service_role and refuses it with a
// statement-level trigger. MIGRATIONS_DIR lets a mutation run point at a copy of
// the migrations with the TRUNCATE guard removed.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const ledgerMigration = '20261107120000_grade_revisions_append_only.sql';
const truncateMigration = '20261108120000_grade_revisions_truncate_guard.sql';
const RETAINED = /grade_revisions is a retained record \(TRUNCATE\)/;

const TENANT = '10000000-0000-0000-0000-000000000801';
const STUDENT = '20000000-0000-0000-0000-000000000801';
const SUBJECT = '30000000-0000-0000-0000-000000000801';
const ASSESSMENT = '40000000-0000-0000-0000-000000000801';
const TERM = '50000000-0000-0000-0000-000000000801';
const WITHDRAWN = '60000000-0000-0000-0000-000000000801';
const REVISION = '70000000-0000-0000-0000-000000000801';
const APPROVER = '80000000-0000-0000-0000-000000000801';
const REQUESTER = '80000000-0000-0000-0000-000000000802';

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
    VALUES ('${WITHDRAWN}', '${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}', '${TERM}',
            70, 100, 'B', '${APPROVER}', now());
  `);
  for (const name of [ledgerMigration, truncateMigration]) {
    await database.exec(await readFile(join(migrationsDirectory, name), 'utf8'));
  }
  // An approved WITHDRAW, applied the way the service does: one revision row is
  // decided by an approver other than the requester, then the grade is marked.
  await database.exec(`
    INSERT INTO grade_revisions (id, tenant_id, grade_id, action, prior_marks_obtained,
      prior_max_marks, reason, client_key, requested_by)
    VALUES ('${REVISION}', '${TENANT}', '${WITHDRAWN}', 'WITHDRAW', 70, 100,
      'transcription error', '90000000-0000-0000-0000-000000000801', '${REQUESTER}');
    UPDATE grade_revisions SET status = 'APPROVED', decided_by = '${APPROVER}', decided_at = now()
    WHERE id = '${REVISION}';
    UPDATE grades SET deleted_at = now(), withdrawn_at = now() WHERE id = '${WITHDRAWN}';
  `);
  return database;
}

async function ledgerRows(database) {
  const result = await database.query('SELECT count(*)::int AS n FROM grade_revisions');
  return result.rows[0].n;
}

async function grade(database) {
  const result = await database.query(
    `SELECT marks_obtained::text AS marks, deleted_at IS NULL AS live,
            withdrawn_at IS NULL AS not_withdrawn
     FROM grades WHERE id = '${WITHDRAWN}'`,
  );
  return result.rows[0];
}

test('truncate guard: the catalog grants service_role no TRUNCATE and installs the statement trigger', async () => {
  const database = await setupDatabase();
  try {
    const privilege = await database.query(
      `SELECT has_table_privilege('service_role', 'public.grade_revisions', 'TRUNCATE') AS granted,
              has_table_privilege('authenticated', 'public.grade_revisions', 'TRUNCATE') AS client_granted`,
    );
    assert.deepEqual(privilege.rows[0], { granted: false, client_granted: false });
    const trigger = await database.query(
      `SELECT tgtype FROM pg_trigger
       WHERE tgname = 'grade_revisions_no_truncate' AND NOT tgisinternal`,
    );
    assert.equal(trigger.rows.length, 1);
    // tgtype bits: ROW=1, TRUNCATE=32 (BEFORE is 2). A STATEMENT-level TRUNCATE trigger has no ROW bit.
    assert.equal(trigger.rows[0].tgtype & 1, 0);
    assert.equal(trigger.rows[0].tgtype & 32, 32);
  } finally {
    await database.close();
  }
});

test('truncate guard: service_role cannot TRUNCATE the ledger', async () => {
  const database = await setupDatabase();
  try {
    await database.exec('SET ROLE service_role');
    await assert.rejects(
      database.exec('TRUNCATE public.grade_revisions'),
      /permission denied for table grade_revisions/,
    );
    await database.exec('RESET ROLE');
    assert.equal(await ledgerRows(database), 1);
  } finally {
    await database.close();
  }
});

test('truncate guard: a TRUNCATE by any role, the owner included, is refused by the statement trigger', async () => {
  const database = await setupDatabase();
  try {
    await assert.rejects(database.exec('TRUNCATE public.grade_revisions'), RETAINED);
    assert.equal(await ledgerRows(database), 1);
  } finally {
    await database.close();
  }
});

test('truncate guard: TRUNCATE public.grades CASCADE cannot erase the ledger', async () => {
  const database = await setupDatabase();
  try {
    await assert.rejects(database.exec('TRUNCATE public.grades CASCADE'), RETAINED);
    assert.equal(await ledgerRows(database), 1);
    assert.deepEqual(await grade(database), {
      marks: '70.00',
      live: false,
      not_withdrawn: false,
    });
  } finally {
    await database.close();
  }
});

test('truncate guard: the withdrawn grade cannot be reversed by DELETE and re-insert after a refused TRUNCATE', async () => {
  const database = await setupDatabase();
  try {
    await assert.rejects(database.exec('TRUNCATE public.grade_revisions'), RETAINED);
    await database.exec('SET ROLE service_role');
    // The approved-withdrawn grade is still referenced by the ledger, so the
    // hard DELETE is refused by the RESTRICT foreign key.
    await assert.rejects(
      database.exec(`DELETE FROM grades WHERE id = '${WITHDRAWN}'`),
      /violates foreign key constraint "grade_revisions_grade_id_fkey"/,
    );
    // And a plain re-insert of the same natural key collides with the live row.
    await assert.rejects(
      database.exec(`
        INSERT INTO grades (tenant_id, student_id, subject_id, assessment_id, term_id,
                            marks_obtained, max_marks, letter_grade)
        VALUES ('${TENANT}', '${STUDENT}', '${SUBJECT}', '${ASSESSMENT}', '${TERM}', 99, 100, 'A')
      `),
      /grades_natural_key/,
    );
    await database.exec('RESET ROLE');
    assert.equal(await ledgerRows(database), 1);
    assert.deepEqual(await grade(database), {
      marks: '70.00',
      live: false,
      not_withdrawn: false,
    });
  } finally {
    await database.close();
  }
});
