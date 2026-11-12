import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-014 / US-90.8 (BP-BLUEPRINT-0586-001): transcript label records are append-only,
 * closed on scope, require an as-of boundary for interim and completeness for final,
 * are unique per tenant intent, and deny direct client access. Runs in-process (pglite).
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110132350_transcript_label_records.sql';

const tenant = '10000000-0000-4000-8000-000000000014';
const request = '20000000-0000-4000-8000-000000000014';
const user = '50000000-0000-4000-8000-000000000014';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE users (id uuid PRIMARY KEY);
    CREATE TABLE transcript_requests (id uuid PRIMARY KEY);
    DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    INSERT INTO tenants VALUES ('${tenant}');
    INSERT INTO users VALUES ('${user}');
    INSERT INTO transcript_requests VALUES ('${request}');
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  return db;
}

const insertLabel = (db, overrides = {}) => {
  const row = {
    scope: 'interim',
    authenticity: 'unofficial',
    as_of: '2026-11-10T00:00:00Z',
    completeness: false,
    intent: crypto.randomUUID(),
    ...overrides,
  };
  return db.query(
    `INSERT INTO transcript_label_records
       (tenant_id, request_id, intent_id, scope, authenticity, as_of,
        completeness_rule_satisfied, recorded_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      tenant,
      request,
      row.intent,
      row.scope,
      row.authenticity,
      row.as_of,
      row.completeness,
      user,
    ],
  );
};

test('FR-014 scope and authenticity are closed values; interim needs an as-of boundary', async () => {
  const db = await setup();
  await assert.rejects(insertLabel(db, { scope: 'draft' }));
  await assert.rejects(insertLabel(db, { authenticity: 'sealed' }));
  await assert.rejects(insertLabel(db, { as_of: null }));
  await db.close();
});

test('FR-014 final requires the completeness rule to be satisfied', async () => {
  const db = await setup();
  await assert.rejects(
    insertLabel(db, { scope: 'final', completeness: false, as_of: null }),
  );
  await insertLabel(db, { scope: 'final', completeness: true, as_of: null });
  await db.close();
});

test('FR-014 label records are append-only: updates and deletes are refused', async () => {
  const db = await setup();
  await insertLabel(db);
  await assert.rejects(
    db.query(`UPDATE transcript_label_records SET scope = 'final'`),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM transcript_label_records`),
    /append-only/,
  );
  await db.close();
});

test('FR-014 one label record per tenant intent_id; client roles are denied by default', async () => {
  const db = await setup();
  const intent = crypto.randomUUID();
  await insertLabel(db, { intent });
  await assert.rejects(insertLabel(db, { intent }));
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'transcript_label_records'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  const grants = await db.query(
    `SELECT grantee FROM information_schema.role_table_grants
      WHERE table_name = 'transcript_label_records' AND grantee IN ('anon', 'authenticated')`,
  );
  assert.equal(grants.rows.length, 0);
  await db.close();
});
