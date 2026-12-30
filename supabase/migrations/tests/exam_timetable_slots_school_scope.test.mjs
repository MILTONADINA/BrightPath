import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * SEC-009 exam_timetable_slots school scope (migration 20261204121500): the
 * school is backfilled from the invigilator, else from a single-school tenant;
 * anything else stays NULL. Runs in-process (pglite); no shared stack is
 * touched.
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261204121500_exam_timetable_slots_school_scope.sql';

const multiTenant = '10000000-0000-4000-8000-0000000000a1';
const singleTenant = '10000000-0000-4000-8000-0000000000a2';
const schoolA = '20000000-0000-4000-8000-00000000000a';
const schoolB = '20000000-0000-4000-8000-00000000000b';
const group = '20000000-0000-4000-8000-0000000000aa';
const schoolSingle = '20000000-0000-4000-8000-00000000000c';
const staffB = '30000000-0000-4000-8000-00000000000b';
const slotInvigilated = '40000000-0000-4000-8000-000000000001';
const slotAmbiguous = '40000000-0000-4000-8000-000000000002';
const slotSingle = '40000000-0000-4000-8000-000000000003';

async function setupBeforeMigration() {
  const db = new PGlite();
  await db.exec(`
    CREATE SCHEMA IF NOT EXISTS public;
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      type varchar(50) NOT NULL
    );
    CREATE UNIQUE INDEX organizations_id_tenant_key
      ON public.organizations (id, tenant_id);
    CREATE TABLE public.staff (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL
    );
    CREATE TABLE public.exam_timetable_slots (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      invigilator_id uuid
    );
    ALTER TABLE public.exam_timetable_slots ENABLE ROW LEVEL SECURITY;
    CREATE POLICY exam_timetable_slots_tenant_iso ON public.exam_timetable_slots
      FOR ALL USING (true);
    INSERT INTO public.organizations VALUES
      ('${schoolA}', '${multiTenant}', 'school'),
      ('${schoolB}', '${multiTenant}', 'school'),
      ('${group}', '${singleTenant}', 'group'),
      ('${schoolSingle}', '${singleTenant}', 'school');
    INSERT INTO public.staff VALUES ('${staffB}', '${multiTenant}', '${schoolB}');
    INSERT INTO public.exam_timetable_slots VALUES
      ('${slotInvigilated}', '${multiTenant}', '${staffB}'),
      ('${slotAmbiguous}', '${multiTenant}', NULL),
      ('${slotSingle}', '${singleTenant}', NULL);
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  return db;
}

async function schoolOf(db, slot) {
  const { rows } = await db.query(
    'SELECT organization_id FROM public.exam_timetable_slots WHERE id = $1',
    [slot],
  );
  return rows[0].organization_id;
}

test('SEC-009 a slot takes its invigilator school', async () => {
  const db = await setupBeforeMigration();
  assert.equal(await schoolOf(db, slotInvigilated), schoolB);
  await db.close();
});

test('SEC-009 a slot of a single-school tenant takes that school (a group root is not a school)', async () => {
  const db = await setupBeforeMigration();
  assert.equal(await schoolOf(db, slotSingle), schoolSingle);
  await db.close();
});

test('SEC-009 a slot that cannot be attributed unambiguously stays NULL', async () => {
  const db = await setupBeforeMigration();
  assert.equal(await schoolOf(db, slotAmbiguous), null);
  await db.close();
});

test('SEC-009 a slot cannot be filed under another tenant school', async () => {
  const db = await setupBeforeMigration();
  await assert.rejects(
    db.query(
      'INSERT INTO public.exam_timetable_slots (id, tenant_id, organization_id) VALUES (gen_random_uuid(), $1, $2)',
      [singleTenant, schoolA],
    ),
  );
  await db.close();
});

test('SEC-009 the migration keeps RLS enabled and adds no policy', async () => {
  const db = await setupBeforeMigration();
  const { rows } = await db.query(
    `SELECT c.relrowsecurity AS rls,
            (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
       FROM pg_class c
      WHERE c.oid = 'public.exam_timetable_slots'::regclass`,
  );
  assert.equal(rows[0].rls, true);
  assert.equal(rows[0].policies, 1);
  await db.close();
});

test('SEC-009 the migration timestamp is unique in the migration chain', async () => {
  const { readdir } = await import('node:fs/promises');
  const prefix = migrationName.slice(0, 14);
  const same = (await readdir(migrations)).filter((f) => f.startsWith(`${prefix}_`));
  assert.deepEqual(same, [migrationName]);
});
