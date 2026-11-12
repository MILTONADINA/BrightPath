import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * ADR-006 transcript request school scope (migration 20261110151247): the school is
 * backfilled from the student's school, then required. Runs in-process (pglite); no
 * shared stack is touched.
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110124224_transcript_request_school_scope.sql';

const tenant = '10000000-0000-4000-8000-000000000090';
const schoolA = '20000000-0000-4000-8000-00000000000a';
const student = '30000000-0000-4000-8000-000000000090';
const request = '40000000-0000-4000-8000-000000000090';

async function setupBeforeMigration() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (id uuid PRIMARY KEY);
    CREATE TABLE students (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL
    );
    CREATE TABLE transcript_requests (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      student_id uuid NOT NULL
    );
    INSERT INTO tenants VALUES ('${tenant}');
    INSERT INTO organizations VALUES ('${schoolA}');
    INSERT INTO students VALUES ('${student}', '${tenant}', '${schoolA}');
    INSERT INTO transcript_requests VALUES ('${request}', '${tenant}', '${student}');
  `);
  return db;
}

test('ADR-006 the existing request is backfilled from the student school, then required', async () => {
  const db = await setupBeforeMigration();
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  const { rows } = await db.query(
    'SELECT organization_id FROM transcript_requests WHERE id = $1',
    [request],
  );
  assert.equal(rows[0].organization_id, schoolA);
  await db.close();
});

test('ADR-006 a request without a school is refused after the migration', async () => {
  const db = await setupBeforeMigration();
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  await assert.rejects(
    db.query(
      'INSERT INTO transcript_requests (id, tenant_id, student_id) VALUES (gen_random_uuid(), $1, $2)',
      [tenant, student],
    ),
  );
  await db.close();
});
