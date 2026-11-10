import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-ENROLMENT-CREATE-001 batch: the per-item intent table is the restart key.
// It must be tenant-unique per intent, reject a blank payload digest, and deny
// direct client access (the backend's service role is the only writer).
const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110100000_enrollment_batch_intents.sql';

const tenantA = '10000000-0000-4000-8000-000000000301';
const tenantB = '10000000-0000-4000-8000-000000000302';
const school = '20000000-0000-4000-8000-000000000301';
const enrollment = '30000000-0000-4000-8000-000000000301';
const intent = '40000000-0000-4000-8000-000000000301';
const actor = '50000000-0000-4000-8000-000000000301';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (id uuid PRIMARY KEY);
    CREATE TABLE student_enrollments (id uuid PRIMARY KEY);
    INSERT INTO tenants VALUES ('${tenantA}'), ('${tenantB}');
    INSERT INTO organizations VALUES ('${school}');
    INSERT INTO student_enrollments VALUES ('${enrollment}');
  `);
  const sql = await readFile(join(migrations, migrationName), 'utf8');
  await db.exec(sql);
  return db;
}

function insertIntent(db, tenantId, digest = 'a'.repeat(64)) {
  return db.query(
    `INSERT INTO enrollment_batch_intents
       (tenant_id, organization_id, intent_id, enrollment_id, payload_digest, created_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [tenantId, school, intent, enrollment, digest, actor],
  );
}

test('enrollment batch intents enable RLS and deny direct client access', async () => {
  const db = await setup();
  try {
    const rls = await db.query(
      `SELECT relrowsecurity FROM pg_class
        WHERE oid = 'public.enrollment_batch_intents'::regclass`,
    );
    assert.equal(rls.rows[0].relrowsecurity, true);
    const policies = await db.query(
      `SELECT policyname, roles::text AS roles, qual, with_check
         FROM pg_policies WHERE tablename = 'enrollment_batch_intents'`,
    );
    assert.equal(policies.rows.length, 1);
    assert.match(policies.rows[0].roles, /anon/);
    assert.match(policies.rows[0].roles, /authenticated/);
    assert.equal(policies.rows[0].qual, 'false');
    assert.equal(policies.rows[0].with_check, 'false');
  } finally {
    await db.close();
  }
});

test('a membership intent is recorded once per tenant; a replay cannot create a second row', async () => {
  const db = await setup();
  try {
    await insertIntent(db, tenantA);
    await assert.rejects(insertIntent(db, tenantA), (error) => error.code === '23505');
    // The same intent id in another tenant is an independent intent.
    await insertIntent(db, tenantB);
    const count = await db.query(
      'SELECT count(*)::int AS n FROM enrollment_batch_intents',
    );
    assert.equal(count.rows[0].n, 2);
  } finally {
    await db.close();
  }
});

test('a blank payload digest is refused', async () => {
  const db = await setup();
  try {
    await assert.rejects(insertIntent(db, tenantA, '   '), (error) => error.code === '23514');
  } finally {
    await db.close();
  }
});
