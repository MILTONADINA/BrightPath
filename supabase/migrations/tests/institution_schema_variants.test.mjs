// Run: node --test supabase/migrations/tests/institution_schema_variants.test.mjs
// Applies the real institution_schema_variants migration to in-process Postgres
// (PGlite) and proves FR-009 at the database boundary: the closed variant catalogue
// starts EMPTY (no CBC/KCSE/WAEC/term fixture is a default), admission needs a recorded
// decision, rows are append-only, and client roles are denied by RLS and by grants.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const ROLES = `
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
`;

async function migrationSql() {
  const files = (await readdir(migrationsDir))
    .filter((f) => /^\d{14}_institution_schema_variants\.sql$/.test(f))
    .sort();
  assert.equal(files.length, 1, 'exactly one institution_schema_variants migration');
  return readFile(join(migrationsDir, files[0]), 'utf8');
}

const opened = [];

async function freshDb() {
  const db = new PGlite();
  opened.push(db);
  await db.exec(ROLES);
  await db.exec(await migrationSql());
  return db;
}

after(async () => {
  for (const db of opened) await db.close();
});

test('FR-009: the institution_schema_variants catalogue starts empty, so no curriculum fixture is a default', async () => {
  const db = await freshDb();
  const { rows } = await db.query('SELECT count(*)::int AS n FROM public.institution_schema_variants');
  assert.equal(rows[0].n, 0);
});

test('FR-009: the catalogue table has row-level security enabled', async () => {
  const db = await freshDb();
  const { rows } = await db.query(
    "SELECT relrowsecurity FROM pg_class WHERE oid = 'public.institution_schema_variants'::regclass",
  );
  assert.equal(rows[0].relrowsecurity, true);
});

test('FR-009: an admitted variant needs a recorded admission decision; a blank decision is refused', async () => {
  const db = await freshDb();
  await assert.rejects(
    db.query(
      `INSERT INTO public.institution_schema_variants (kind, name, version, institution_type, admitted_by_decision)
       VALUES ('curriculum', 'CBC', '1', 'PRIMARY', '   ')`,
    ),
    /check constraint/,
  );
});

test('FR-009: an unsupported institution type or kind cannot be admitted', async () => {
  const db = await freshDb();
  await assert.rejects(
    db.query(
      `INSERT INTO public.institution_schema_variants (kind, name, version, institution_type, admitted_by_decision)
       VALUES ('curriculum', 'KCSE', '1', 'ANY', 'DEC-1')`,
    ),
    /check constraint/,
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.institution_schema_variants (kind, name, version, institution_type, admitted_by_decision)
       VALUES ('exam', 'WAEC', '1', 'SECONDARY', 'DEC-1')`,
    ),
    /check constraint/,
  );
});

test('FR-009: an admitted variant is append-only: update and delete are refused', async () => {
  const db = await freshDb();
  await db.query(
    `INSERT INTO public.institution_schema_variants (kind, name, version, institution_type, admitted_by_decision)
     VALUES ('curriculum', 'Example schema', '1', 'SECONDARY', 'DEC-TEST-1')`,
  );
  await assert.rejects(
    db.query("UPDATE public.institution_schema_variants SET name = 'changed'"),
    /append-only/,
  );
  await assert.rejects(db.query('DELETE FROM public.institution_schema_variants'), /append-only/);
});

test('FR-009: client roles cannot read or write the catalogue (RLS and grants deny both)', async () => {
  const db = await freshDb();
  for (const role of ['anon', 'authenticated']) {
    await db.query(`SET ROLE ${role}`);
    await assert.rejects(db.query('SELECT count(*) FROM public.institution_schema_variants'), /permission denied/);
    await assert.rejects(
      db.query(
        `INSERT INTO public.institution_schema_variants (kind, name, version, institution_type, admitted_by_decision)
         VALUES ('curriculum', 'X', '1', 'SECONDARY', 'DEC-1')`,
      ),
      /permission denied|row-level security/,
    );
    await db.query('RESET ROLE');
  }
});
