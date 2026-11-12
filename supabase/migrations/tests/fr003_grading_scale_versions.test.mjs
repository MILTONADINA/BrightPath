import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-003 (BP-BLUEPRINT-0580-001): grading_scale_versions is append-only, RLS-enabled
 * and tenant-scoped. Runs in-process (pglite); no shared stack is touched.
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110122208_grading_scale_versions.sql';

const tenant = '10000000-0000-4000-8000-000000000003';
const user = '50000000-0000-4000-8000-000000000003';
const version = '60000000-0000-4000-8000-000000000003';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE users (id uuid PRIMARY KEY);
    DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    INSERT INTO tenants VALUES ('${tenant}');
    INSERT INTO users VALUES ('${user}');
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  await db.query(
    `INSERT INTO grading_scale_versions (id, tenant_id, version_no, intent_id, spec, created_by)
     VALUES ($1, $2, 1, gen_random_uuid(), '{"input_unit":"percent"}'::jsonb, $3)`,
    [version, tenant, user],
  );
  return db;
}

test('FR-003 an activated grading scale version is append-only and never updated or deleted', async () => {
  const db = await setup();
  try {
    await assert.rejects(
      db.query("UPDATE grading_scale_versions SET spec = '{}'::jsonb WHERE id = $1", [version]),
      /append-only/,
    );
    await assert.rejects(
      db.query('DELETE FROM grading_scale_versions WHERE id = $1', [version]),
      /append-only/,
    );
  } finally {
    await db.close();
  }
});

test('FR-003 a version number is unique per tenant and an intent is unique per tenant', async () => {
  const db = await setup();
  try {
    await assert.rejects(
      db.query(
        `INSERT INTO grading_scale_versions (tenant_id, version_no, intent_id, spec, created_by)
         VALUES ($1, 1, gen_random_uuid(), '{}'::jsonb, $2)`,
        [tenant, user],
      ),
      /grading_scale_versions_version_unique/,
    );
    await assert.rejects(
      db.query(
        `INSERT INTO grading_scale_versions (tenant_id, version_no, intent_id, spec, created_by)
         VALUES ($1, 2, (SELECT intent_id FROM grading_scale_versions WHERE id = $2), '{}'::jsonb, $3)`,
        [tenant, version, user],
      ),
      /grading_scale_versions_intent_unique/,
    );
  } finally {
    await db.close();
  }
});

test('FR-003 the table has row level security enabled', async () => {
  const db = await setup();
  try {
    const result = await db.query(
      "SELECT relrowsecurity FROM pg_class WHERE relname = 'grading_scale_versions'",
    );
    assert.deepEqual(result.rows, [{ relrowsecurity: true }]);
  } finally {
    await db.close();
  }
});
