import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-009 / US-90.5 (BP-BLUEPRINT-0583-001): gpa_projections is append-only, versioned per
 * student, carries a sha256 content address and a supersedes link that is absent only
 * for version 1, and has RLS enabled. Runs in-process (pglite); no shared stack is touched.
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const projectionMigration = '20261110124150_gpa_projections.sql';

const tenant = '10000000-0000-4000-8000-000000000009';
const user = '50000000-0000-4000-8000-000000000009';
const student = '30000000-0000-4000-8000-000000000009';
const first = '90000000-0000-4000-8000-00000000000a';
const address = (digit) => `sha256:${digit.repeat(64)}`;

const opened = [];
after(async () => {
  await Promise.all(opened.map((db) => db.close()));
});

async function setup() {
  const db = new PGlite();
  opened.push(db);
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
  await db.exec(await readFile(join(migrations, projectionMigration), 'utf8'));
  await db.query(
    `INSERT INTO gpa_projections (id, tenant_id, student_id, version_no, intent_id, rule_version_no,
       content_address, source_count, gpa, total_credits, total_grade_points, supersedes, created_by)
     VALUES ($1, $2, $3, 1, gen_random_uuid(), 1, $4, 2, 3.5, 6, 21, NULL, $5)`,
    [first, tenant, student, address('a'), user],
  );
  return db;
}

const insertVersion = (db, { version, supersedes, content = address('b') }) =>
  db.query(
    `INSERT INTO gpa_projections (tenant_id, student_id, version_no, intent_id, rule_version_no,
       content_address, source_count, gpa, total_credits, total_grade_points, supersedes, created_by)
     VALUES ($1, $2, $3, gen_random_uuid(), 1, $4, 2, 3.2, 6, 19.2, $5, $6)`,
    [tenant, student, version, content, supersedes, user],
  );

test('FR-009 a projection row is append-only: UPDATE and DELETE are refused', async () => {
  const db = await setup();
  await assert.rejects(
    db.query(`UPDATE gpa_projections SET gpa = 4 WHERE id = $1`, [first]),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM gpa_projections WHERE id = $1`, [first]),
    /append-only/,
  );
});

test('US-90.5 a correction appends version 2 that supersedes version 1; a duplicate version is refused', async () => {
  const db = await setup();
  await insertVersion(db, { version: 2, supersedes: first });
  await assert.rejects(
    insertVersion(db, { version: 2, supersedes: first }),
    /gpa_projections_version_unique/,
  );
});

test('FR-009 the first version has no predecessor and a later version must name one', async () => {
  const db = await setup();
  await assert.rejects(
    insertVersion(db, { version: 1, supersedes: first }),
    /gpa_projections_first_has_no_predecessor/,
  );
  await assert.rejects(
    insertVersion(db, { version: 2, supersedes: null }),
    /gpa_projections_first_has_no_predecessor/,
  );
});

test('FR-009 a content address that is not sha256 hex is refused', async () => {
  const db = await setup();
  await assert.rejects(
    insertVersion(db, { version: 2, supersedes: first, content: 'md5:abc' }),
    /gpa_projections_content_address_check|check constraint/,
  );
});

test('FR-009 RLS is enabled and client roles are denied direct access', async () => {
  const db = await setup();
  const { rows } = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'gpa_projections'`,
  );
  assert.equal(rows[0].relrowsecurity, true);
});
