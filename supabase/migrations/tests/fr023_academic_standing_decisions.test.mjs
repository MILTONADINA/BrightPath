import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-023 / US-90.12 (BP-BLUEPRINT-0590-001): academic standing decisions are append-only,
 * versioned per learner, carry notice and an appeal deadline after the notice, and deny
 * direct client access. Runs in-process (pglite); no shared stack is touched.
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110124120_academic_standing_decisions.sql';

const tenant = '10000000-0000-4000-8000-000000000023';
const student = '30000000-0000-4000-8000-000000000023';
const user = '50000000-0000-4000-8000-000000000023';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE users (id uuid PRIMARY KEY);
    CREATE TABLE students (id uuid PRIMARY KEY);
    DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    INSERT INTO tenants VALUES ('${tenant}');
    INSERT INTO users VALUES ('${user}');
    INSERT INTO students VALUES ('${student}');
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  return db;
}

const insertDecision = (db, no, intent = crypto.randomUUID()) =>
  db.query(
    `INSERT INTO academic_standing_decisions
       (tenant_id, student_id, intent_id, decision_no, standing_code, programme_rule_ref,
        evidence_ref, reason, notice_issued_at, appeal_deadline, decided_by)
     VALUES ($1, $2, $3, $4, 'probation', 'rule-1', 'ev-1', 'reason', now(), now() + interval '14 days', $5)`,
    [tenant, student, intent, no, user],
  );

test('FR-023 a decision needs a closed standing code, a reason and an appeal deadline after notice', async () => {
  const db = await setup();
  await assert.rejects(
    db.query(
      `INSERT INTO academic_standing_decisions
         (tenant_id, student_id, intent_id, decision_no, standing_code, programme_rule_ref,
          evidence_ref, reason, notice_issued_at, appeal_deadline, decided_by)
       VALUES ($1, $2, gen_random_uuid(), 1, 'gpa_probation', 'r', 'e', 'x', now(), now() + interval '1 day', $3)`,
      [tenant, student, user],
    ),
  );
  await assert.rejects(
    db.query(
      `INSERT INTO academic_standing_decisions
         (tenant_id, student_id, intent_id, decision_no, standing_code, programme_rule_ref,
          evidence_ref, reason, notice_issued_at, appeal_deadline, decided_by)
       VALUES ($1, $2, gen_random_uuid(), 1, 'probation', 'r', 'e', '   ', now(), now() + interval '1 day', $3)`,
      [tenant, student, user],
    ),
  );
  await assert.rejects(
    db.query(
      `INSERT INTO academic_standing_decisions
         (tenant_id, student_id, intent_id, decision_no, standing_code, programme_rule_ref,
          evidence_ref, reason, notice_issued_at, appeal_deadline, decided_by)
       VALUES ($1, $2, gen_random_uuid(), 1, 'probation', 'r', 'e', 'x', now(), now() - interval '1 day', $3)`,
      [tenant, student, user],
    ),
  );
  await db.close();
});

test('FR-023 decisions are append-only: updates and deletes are refused', async () => {
  const db = await setup();
  await insertDecision(db, 1);
  await assert.rejects(
    db.query(`UPDATE academic_standing_decisions SET standing_code = 'good_standing'`),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM academic_standing_decisions`),
    /append-only/,
  );
  await db.close();
});

test('FR-023 one decision number per learner and one row per intent', async () => {
  const db = await setup();
  const intent = crypto.randomUUID();
  await insertDecision(db, 1, intent);
  await assert.rejects(insertDecision(db, 1));
  await assert.rejects(insertDecision(db, 2, intent));
  await insertDecision(db, 2);
  await db.close();
});

test('FR-023 RLS is enabled on academic standing decisions', async () => {
  const db = await setup();
  await insertDecision(db, 1);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'academic_standing_decisions'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  await db.close();
});
