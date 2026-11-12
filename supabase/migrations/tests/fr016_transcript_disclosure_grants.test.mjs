import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-016 / FR-022 (BP-BLUEPRINT-0587-001, BP-BLUEPRINT-0589-001): disclosure grants and
 * request selections are append-only, closed on status and transcript type, unique per
 * tenant intent, and deny direct client access. Runs in-process (pglite).
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110124139_transcript_disclosure_grants.sql';

const tenant = '10000000-0000-4000-8000-000000000016';
const request = '20000000-0000-4000-8000-000000000016';
const user = '50000000-0000-4000-8000-000000000016';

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

const insertGrant = (db, status = 'granted', intent = crypto.randomUUID()) =>
  db.query(
    `INSERT INTO transcript_disclosure_grants
       (tenant_id, intent_id, purpose_code, recipient_id, status, granted_by)
     VALUES ($1, $2, 'transfer', 'school-B', $3, $4)`,
    [tenant, intent, status, user],
  );

const insertSelection = (db, type = 'unofficial') =>
  db.query(
    `INSERT INTO transcript_request_selections
       (tenant_id, request_id, intent_id, purpose_code, recipient_id, transcript_type, selected_by)
     VALUES ($1, $2, $3, 'transfer', 'school-B', $4, $5)`,
    [tenant, request, crypto.randomUUID(), type, user],
  );

test('FR-016 grant status and selected transcript type are closed values', async () => {
  const db = await setup();
  await assert.rejects(insertGrant(db, 'pending'));
  await assert.rejects(insertSelection(db, 'sealed'));
  await insertGrant(db, 'withdrawn');
  await insertSelection(db, 'official');
  await db.close();
});

test('FR-016 grants and selections are append-only: updates and deletes are refused', async () => {
  const db = await setup();
  await insertGrant(db);
  await insertSelection(db);
  await assert.rejects(
    db.query(`UPDATE transcript_disclosure_grants SET status = 'withdrawn'`),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM transcript_request_selections`),
    /append-only/,
  );
  await db.close();
});

test('FR-016 one row per tenant intent_id; RLS on and client roles denied', async () => {
  const db = await setup();
  const intent = crypto.randomUUID();
  await insertGrant(db, 'granted', intent);
  await assert.rejects(insertGrant(db, 'granted', intent));
  const rls = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class
      WHERE relname IN ('transcript_disclosure_grants', 'transcript_request_selections')`,
  );
  assert.equal(rls.rows.length, 2);
  for (const row of rls.rows) assert.equal(row.relrowsecurity, true);
  const grants = await db.query(
    `SELECT table_name FROM information_schema.role_table_grants
      WHERE table_name IN ('transcript_disclosure_grants', 'transcript_request_selections')
        AND grantee IN ('anon', 'authenticated')`,
  );
  assert.equal(grants.rows.length, 0);
  await db.close();
});
