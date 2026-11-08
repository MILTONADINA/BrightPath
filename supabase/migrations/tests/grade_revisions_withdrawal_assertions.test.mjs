import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-GRADE-CORRECT-001 / BP-GRADE-WITHDRAW-001: runs the SQL assertion suite
// (fixtures/grade_revisions_withdrawal.sql) after the ledger and TRUNCATE-guard
// migrations. Each assertion block raises unless the forbidden write is refused,
// so any accepted forbidden write makes exec() reject. The suite rolls back itself.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const fixturePath = join(thisDirectory, 'fixtures', 'grade_revisions_withdrawal.sql');
const migrations = [
  '20261107120000_grade_revisions_append_only.sql',
  '20261108120000_grade_revisions_truncate_guard.sql',
  '20261108170000_grade_withdrawal_ledger_guard.sql',
];

async function setupDatabase() {
  const database = new PGlite();
  // The suite inserts grades without the student/subject/assessment/term keys, so
  // those columns are nullable here; the trigger logic under test does not use them.
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE users (id uuid PRIMARY KEY);
    CREATE TABLE grades (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id),
      student_id uuid NULL,
      subject_id uuid NULL,
      assessment_id uuid NULL,
      term_id uuid NULL,
      marks_obtained numeric(6, 2) NOT NULL,
      max_marks integer NOT NULL,
      letter_grade varchar(5),
      remarks text,
      verified_by uuid,
      verified_at timestamptz,
      deleted_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);
  for (const name of migrations) {
    await database.exec(await readFile(join(migrationsDirectory, name), 'utf8'));
  }
  return database;
}

test('grade revisions SQL suite passes against the ledger and TRUNCATE-guard migrations', async () => {
  const database = await setupDatabase();
  try {
    const suite = await readFile(fixturePath, 'utf8');
    await database.exec(suite);
    // The suite ends in ROLLBACK, so nothing it inserted remains.
    const left = await database.query('SELECT count(*)::int AS n FROM grade_revisions');
    assert.equal(left.rows[0].n, 0);
  } finally {
    await database.close();
  }
});
