import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-028 (BP-BLUEPRINT-0594-001): appeal events are closed in shape, one filing per
 * decision, one outcome per filing, append-only, and deny direct client access. A late
 * filing needs a recorded exception. Runs in-process (pglite).
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110164611_academic_standing_appeals.sql';

const tenant = '10000000-0000-4000-8000-000000000028';
const student = '20000000-0000-4000-8000-000000000028';
const user = '50000000-0000-4000-8000-000000000028';
const decision = '60000000-0000-4000-8000-000000000028';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE users (id uuid PRIMARY KEY);
    CREATE TABLE students (id uuid PRIMARY KEY);
    CREATE TABLE academic_standing_decisions (id uuid PRIMARY KEY);
    DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    INSERT INTO tenants VALUES ('${tenant}');
    INSERT INTO users VALUES ('${user}');
    INSERT INTO students VALUES ('${student}');
    INSERT INTO academic_standing_decisions VALUES ('${decision}');
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  return db;
}

const filing = (db, over = {}) => {
  const row = { late: false, reason: null, ...over };
  return db.query(
    `INSERT INTO academic_standing_appeals
       (tenant_id, student_id, decision_id, intent_id, kind, filed_after_deadline,
        deadline_exception_reason, actor_id)
     VALUES ($1, $2, $3, $4, 'filed', $5, $6, $7)`,
    [tenant, student, decision, crypto.randomUUID(), row.late, row.reason, user],
  );
};

const outcome = (db, appealId, value = 'upheld', reason = 'reasoned') =>
  db.query(
    `INSERT INTO academic_standing_appeals
       (tenant_id, student_id, decision_id, intent_id, kind, appeal_id, outcome, reason, actor_id)
     VALUES ($1, $2, $3, $4, 'outcome', $5, $6, $7, $8)`,
    [tenant, student, decision, crypto.randomUUID(), appealId, value, reason, user],
  );

test('FR-028 a late filing without a recorded exception is refused; with one it is admitted', async () => {
  const db = await setup();
  await assert.rejects(filing(db, { late: true, reason: null }));
  await filing(db, { late: true, reason: 'medical certificate' });
  await db.close();
});

test('FR-028 outcome shape: an outcome must name its filing, a value and a reason', async () => {
  const db = await setup();
  await filing(db);
  const { rows } = await db.query(
    `SELECT id FROM academic_standing_appeals WHERE kind = 'filed'`,
  );
  await assert.rejects(outcome(db, rows[0].id, 'withdrawn'));
  await assert.rejects(outcome(db, rows[0].id, 'upheld', '   '));
  await assert.rejects(
    db.query(
      `INSERT INTO academic_standing_appeals
         (tenant_id, student_id, decision_id, intent_id, kind, outcome, reason, actor_id)
       VALUES ($1, $2, $3, $4, 'outcome', 'upheld', 'r', $5)`,
      [tenant, student, decision, crypto.randomUUID(), user],
    ),
  );
  await db.close();
});

test('FR-028 one filing per decision and one outcome per filing; a second is refused', async () => {
  const db = await setup();
  await filing(db);
  await assert.rejects(filing(db), /duplicate key/);
  const { rows } = await db.query(
    `SELECT id FROM academic_standing_appeals WHERE kind = 'filed'`,
  );
  await outcome(db, rows[0].id, 'overturned');
  await assert.rejects(outcome(db, rows[0].id, 'upheld'), /duplicate key/);
  await db.close();
});

test('FR-028 appeal events are append-only: updates and deletes are refused', async () => {
  const db = await setup();
  await filing(db);
  await assert.rejects(
    db.query(`UPDATE academic_standing_appeals SET outcome = 'upheld'`),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM academic_standing_appeals`),
    /append-only/,
  );
  await db.close();
});

test('FR-028 RLS is on and client roles are denied', async () => {
  const db = await setup();
  const rls = await db.query(`
    SELECT relrowsecurity FROM pg_class WHERE relname = 'academic_standing_appeals'`);
  assert.equal(rls.rows[0].relrowsecurity, true);
  const grants = await db.query(`
    SELECT count(*)::int AS n FROM information_schema.role_table_grants
    WHERE table_name = 'academic_standing_appeals'
      AND grantee IN ('anon', 'authenticated')`);
  assert.equal(grants.rows[0].n, 0);
  await db.close();
});
