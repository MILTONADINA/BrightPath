import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const FILE = '20261204090000_batch_operations_organization_scope.sql';

const T1 = '00000000-0000-0000-0000-0000000000a1';
const T2 = '00000000-0000-0000-0000-0000000000a2';
const SCHOOL_A = '00000000-0000-0000-0000-0000000000b1';
const SCHOOL_T2 = '00000000-0000-0000-0000-0000000000b2';
const U_A = '00000000-0000-0000-0000-0000000000c1';
const U_NOSCHOOL = '00000000-0000-0000-0000-0000000000c2';
const U_CROSS = '00000000-0000-0000-0000-0000000000c3';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid);
    CREATE TABLE public.batch_operations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      operation_type text NOT NULL,
      entity_type text NOT NULL,
      started_by uuid);
    INSERT INTO public.tenants VALUES ('${T1}'), ('${T2}');
    INSERT INTO public.organizations VALUES ('${SCHOOL_A}', '${T1}'), ('${SCHOOL_T2}', '${T2}');
    INSERT INTO public.profiles VALUES
      ('${U_A}', '${T1}', '${SCHOOL_A}'),
      ('${U_NOSCHOOL}', '${T1}', NULL),
      ('${U_CROSS}', '${T1}', '${SCHOOL_T2}');
    INSERT INTO public.batch_operations (id, tenant_id, operation_type, entity_type, started_by) VALUES
      ('00000000-0000-0000-0000-0000000000d1', '${T1}', 'promotion', 'student', '${U_A}'),
      ('00000000-0000-0000-0000-0000000000d2', '${T1}', 'promotion', 'student', '${U_NOSCHOOL}'),
      ('00000000-0000-0000-0000-0000000000d3', '${T1}', 'promotion', 'student', '${U_CROSS}'),
      ('00000000-0000-0000-0000-0000000000d4', '${T1}', 'promotion', 'student', NULL);
  `);
  await db.exec(await readFile(join(migrations, FILE), 'utf8'));
  return db;
}

test('backfill stamps only runs whose starter school is in the same tenant', async () => {
  const db = await setup();
  try {
    const { rows } = await db.query(
      'SELECT id, organization_id FROM public.batch_operations ORDER BY id',
    );
    assert.deepEqual(
      rows.map((r) => r.organization_id),
      [SCHOOL_A, null, null, null],
    );
  } finally {
    await db.close();
  }
});

test('the column rejects a school that does not exist', async () => {
  const db = await setup();
  try {
    await assert.rejects(
      db.query(
        `UPDATE public.batch_operations SET organization_id = gen_random_uuid()`,
      ),
    );
  } finally {
    await db.close();
  }
});

test('the migration is idempotent', async () => {
  const db = await setup();
  try {
    await db.exec(await readFile(join(migrations, FILE), 'utf8'));
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM public.batch_operations WHERE organization_id IS NOT NULL`,
    );
    assert.equal(rows[0].n, 1);
  } finally {
    await db.close();
  }
});
