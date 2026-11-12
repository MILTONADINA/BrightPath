import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-005 / FR-006 (BP-BLUEPRINT-0581-001): result_mappings is append-only, versioned
 * per grade, supersedes exactly the previous version, accepts only the server-derived
 * unit, and has RLS enabled. Runs in-process (pglite); no shared stack is touched.
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const scaleMigration = '20261110124109_grading_scale_versions.sql';
const mappingMigration = '20261110124116_result_mappings.sql';

const tenant = '10000000-0000-4000-8000-000000000005';
const user = '50000000-0000-4000-8000-000000000005';
const grade = '40000000-0000-4000-8000-000000000005';
const scale = '70000000-0000-4000-8000-000000000005';
const first = '90000000-0000-4000-8000-000000000005';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE users (id uuid PRIMARY KEY);
    CREATE TABLE grades (id uuid PRIMARY KEY);
    DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    INSERT INTO tenants VALUES ('${tenant}');
    INSERT INTO users VALUES ('${user}');
    INSERT INTO grades VALUES ('${grade}');
  `);
  await db.exec(await readFile(join(migrations, scaleMigration), 'utf8'));
  await db.exec(await readFile(join(migrations, mappingMigration), 'utf8'));
  await db.query(
    `INSERT INTO grading_scale_versions (id, tenant_id, version_no, intent_id, spec, created_by)
     VALUES ($1, $2, 1, gen_random_uuid(), '{}'::jsonb, $3)`,
    [scale, tenant, user],
  );
  await db.query(
    `INSERT INTO result_mappings (id, tenant_id, grade_id, version_no, intent_id, scale_version_id,
       source_marks, source_max_marks, source_percent, unit, label, points, supersedes, created_by)
     VALUES ($1, $2, $3, 1, gen_random_uuid(), $4, 69.5, 100, 69.5, 'percent', 'F', 0, NULL, $5)`,
    [first, tenant, grade, scale, user],
  );
  return db;
}

const insertVersion = (db, { version, supersedes, unit = 'percent', intent }) =>
  db.query(
    `INSERT INTO result_mappings (tenant_id, grade_id, version_no, intent_id, scale_version_id,
       source_marks, source_max_marks, source_percent, unit, label, points, supersedes, created_by)
     VALUES ($1, $2, $3, $4, $5, 70, 100, 70, $6, 'C', 2, $7, $8)`,
    [tenant, grade, version, intent ?? '11111111-1111-4111-8111-111111111111', scale, unit, supersedes, user],
  );

test('FR-005 a stored mapping is append-only: it is never updated or deleted', async () => {
  const db = await setup();
  try {
    await assert.rejects(
      db.query("UPDATE result_mappings SET label = 'A' WHERE id = $1", [first]),
      /append-only/,
    );
    await assert.rejects(db.query('DELETE FROM result_mappings WHERE id = $1', [first]), /append-only/);
  } finally {
    await db.close();
  }
});

test('FR-005 only the server-derived percent unit is stored; an unknown unit is rejected by the database', async () => {
  const db = await setup();
  try {
    await assert.rejects(
      insertVersion(db, { version: 2, supersedes: first, unit: 'points' }),
      /result_mappings_unit_check/,
    );
  } finally {
    await db.close();
  }
});

test('FR-006 a correction must supersede the previous version and version numbers are unique per grade', async () => {
  const db = await setup();
  try {
    await assert.rejects(
      insertVersion(db, { version: 2, supersedes: null, intent: '22222222-2222-4222-8222-222222222222' }),
      /result_mappings_supersedes_chain/,
    );
    await assert.rejects(
      insertVersion(db, { version: 1, supersedes: null, intent: '33333333-3333-4333-8333-333333333333' }),
      /result_mappings_version_unique/,
    );
    await insertVersion(db, { version: 2, supersedes: first, intent: '44444444-4444-4444-8444-444444444444' });
    const kept = await db.query('SELECT label FROM result_mappings WHERE id = $1', [first]);
    assert.deepEqual(kept.rows, [{ label: 'F' }], 'the original mapping is retained');
  } finally {
    await db.close();
  }
});

test('FR-005 the table has row level security enabled', async () => {
  const db = await setup();
  try {
    const result = await db.query(
      "SELECT relrowsecurity FROM pg_class WHERE relname = 'result_mappings'",
    );
    assert.deepEqual(result.rows, [{ relrowsecurity: true }]);
  } finally {
    await db.close();
  }
});
