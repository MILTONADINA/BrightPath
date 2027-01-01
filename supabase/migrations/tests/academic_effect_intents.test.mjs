// Run: node --test supabase/migrations/tests/academic_effect_intents.test.mjs
// Applies the real academic_effect_intents migration to in-process Postgres (PGlite) and proves
// the database guarantees behind BPA-ACADEMIC-STRUCTURE FR-005: one intent per Idempotency-Key
// per school and operation, a well-formed effect digest, intents that are never updated, and no
// direct client access. Each test is named after its spec row id (features/feature-02-academic-structure.md).
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SIBLING_ORG = '70000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';
const DIGEST = 'a'.repeat(64);

// Parent tables carry only the columns and unique keys the migration references.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    CONSTRAINT organizations_id_tenant_key UNIQUE (id, tenant_id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}'), ('${SIBLING_ORG}', '${TENANT}');
`;

const migrationFile = async () =>
  (await readdir(migrationsDir)).find((name) =>
    /^\d{14}_academic_effect_intents\.sql$/.test(name),
  );

async function freshDb() {
  const db = new PGlite();
  await db.exec(baseSchema);
  await db.exec(await readFile(join(migrationsDir, await migrationFile()), 'utf8'));
  await db.exec(await readFile(join(migrationsDir, '20261215120000_academic_year_create_intent.sql'), 'utf8'));
  await db.exec(await readFile(join(migrationsDir, '20261230003500_academic_class_teacher_intent.sql'), 'utf8'));
  await db.exec(await readFile(join(migrationsDir, '20261230031358_grade_level_create_intent.sql'), 'utf8'));
  return db;
}

async function insertIntent(db, overrides = {}) {
  const row = {
    tenant_id: TENANT,
    organization_id: ORG,
    operation: 'ASSESSMENT_DEFINE',
    idempotency_key: 'key-0001-abcdef',
    effect_digest: DIGEST,
    response: '{"id":"d1"}',
    actor_id: USER,
    ...overrides,
  };
  const keys = Object.keys(row);
  await db.query(
    `INSERT INTO public.academic_effect_intents (${keys.join(', ')})
     VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(row),
  );
}

async function expectReject(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test('FR-005: one intent per Idempotency-Key per school and operation; a reused key is refused by the database', async () => {
  const db = await freshDb();
  await insertIntent(db);
  await expectReject(insertIntent(db), /duplicate key value|unique/);
  // The same key on another school or another operation is a different intent.
  await insertIntent(db, { organization_id: SIBLING_ORG });
  await insertIntent(db, { operation: 'ASSESSMENT_CHANGE' });
  await insertIntent(db, { operation: 'ACADEMIC_YEAR_CREATE' });
  await expectReject(insertIntent(db, { operation: 'ACADEMIC_YEAR_CREATE' }), /duplicate key value|unique/);
  await db.close();
});

test('INV-AUTHZ-615: a grade level creation intent is stored, and the earlier operations still are', async () => {
  const db = await freshDb();
  for (const operation of ['GRADE_LEVEL_CREATE', 'CLASS_TEACHER_ASSIGN', 'ACADEMIC_YEAR_CREATE']) {
    await insertIntent(db, { operation });
  }
  await expectReject(insertIntent(db, { operation: 'GRADE_LEVEL_CREATE' }), /duplicate key value|unique/);
  await db.close();
});

test('FR-005: an intent must carry a 64-character lowercase hex digest and a key of 8 to 128 characters', async () => {
  const db = await freshDb();
  await expectReject(insertIntent(db, { effect_digest: 'not-a-digest' }), /effect_digest_check|violates check/);
  await expectReject(insertIntent(db, { effect_digest: 'A'.repeat(64) }), /violates check/);
  await expectReject(insertIntent(db, { idempotency_key: 'short' }), /violates check/);
  await expectReject(insertIntent(db, { operation: 'ASSESSMENT_DELETE' }), /violates check/);
  await db.close();
});

test('FR-005: an intent is never updated or deleted, even by the backend role', async () => {
  const db = await freshDb();
  await insertIntent(db);
  await db.exec('SET ROLE service_role');
  await expectReject(
    db.query(`UPDATE public.academic_effect_intents SET response = '{}'`),
    /permission denied/,
  );
  await expectReject(db.query('DELETE FROM public.academic_effect_intents'), /permission denied/);
  await db.exec('RESET ROLE');
  await db.close();
});

test('FR-005: anon and authenticated roles cannot read or write intents directly, and RLS is on', async () => {
  const db = await freshDb();
  await insertIntent(db);
  const { rows } = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'academic_effect_intents'`,
  );
  assert.deepEqual(rows, [{ relrowsecurity: true }]);
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    await expectReject(db.query('SELECT id FROM public.academic_effect_intents'), /permission denied/);
    await expectReject(insertIntent(db), /permission denied/);
    await db.exec('RESET ROLE');
  }
  await db.close();
});

test('class teacher intents are accepted and keep the earlier operations', async () => {
  const db = await freshDb();
  for (const [index, operation] of ['CLASS_TEACHER_ASSIGN', 'CLASS_TEACHER_CLEAR', 'ACADEMIC_YEAR_CREATE'].entries()) {
    await insertIntent(db, { operation, idempotency_key: `class-teacher-${index}` });
  }
  await assert.rejects(insertIntent(db, { operation: 'CLASS_TEACHER_OTHER', idempotency_key: 'class-teacher-9' }), /operation_check/);
  await db.close();
});
