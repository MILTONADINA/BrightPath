import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-024 / US-90.12 (BP-BLUEPRINT-0590-001): the support grant and plan tables enforce
 * one-way revocation, no deletion of grants, append-only plans and non-blank plan bodies.
 * Runs in-process (pglite); no shared stack is touched.
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110120235_support_grants_and_plans.sql';

const tenant = '10000000-0000-4000-8000-000000000024';
const student = '30000000-0000-4000-8000-000000000024';
const user = '50000000-0000-4000-8000-000000000024';
const grant = '60000000-0000-4000-8000-000000000024';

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
  await db.query(
    `INSERT INTO support_grants (id, tenant_id, student_id, grantee_id, purpose, intent_id, expires_at, granted_by)
     VALUES ($1, $2, $3, $4, 'support_plan_delivery', gen_random_uuid(), now() + interval '1 day', $4)`,
    [grant, tenant, student, user],
  );
  return db;
}

test('FR-024 a support grant can be revoked once and is never deleted or re-dated', async () => {
  const db = await setup();
  try {
    await db.query('UPDATE support_grants SET revoked_at = now() WHERE id = $1', [grant]);
    await assert.rejects(
      db.query('UPDATE support_grants SET revoked_at = NULL WHERE id = $1', [grant]),
      /one-way revocation/,
    );
    await assert.rejects(
      db.query("UPDATE support_grants SET expires_at = now() + interval '9 days' WHERE id = $1", [grant]),
      /one-way revocation/,
    );
    await assert.rejects(
      db.query('DELETE FROM support_grants WHERE id = $1', [grant]),
      /never deleted/,
    );
  } finally {
    await db.close();
  }
});

test('FR-024 support plan entries are append-only and never blank', async () => {
  const db = await setup();
  try {
    await db.query(
      `INSERT INTO support_plans (tenant_id, student_id, intent_id, plan_body, recorded_by)
       VALUES ($1, $2, gen_random_uuid(), 'Weekly reading support', $3)`,
      [tenant, student, user],
    );
    await assert.rejects(db.query("UPDATE support_plans SET plan_body = 'changed'"), /append-only/);
    await assert.rejects(
      db.query(
        `INSERT INTO support_plans (tenant_id, student_id, intent_id, plan_body, recorded_by)
         VALUES ($1, $2, gen_random_uuid(), '   ', $3)`,
        [tenant, student, user],
      ),
      /support_plans_plan_body_check/,
    );
  } finally {
    await db.close();
  }
});

test('FR-024 both tables have row level security enabled', async () => {
  const db = await setup();
  try {
    const result = await db.query(
      "SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('support_grants', 'support_plans') ORDER BY relname",
    );
    assert.deepEqual(result.rows, [
      { relname: 'support_grants', relrowsecurity: true },
      { relname: 'support_plans', relrowsecurity: true },
    ]);
  } finally {
    await db.close();
  }
});
