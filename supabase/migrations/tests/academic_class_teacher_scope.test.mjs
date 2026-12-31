// Run: node --test supabase/migrations/tests/academic_class_teacher_scope.test.mjs
// Applies the real class teacher scope migration to in-process Postgres (PGlite) and proves
// feature 31 FR-001.e: a class teacher is a live staff member of the section's tenant and school.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const migration = join(dirname(fileURLToPath(import.meta.url)), '..', '20261230003600_class_section_teacher_scope.sql');

const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = uid(1);
const OTHER_TENANT = uid(2);
const SCHOOL = uid(3);
const SIBLING = uid(4);

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE TABLE public.classes (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid);
  CREATE TABLE public.programs (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid);
  CREATE TABLE public.class_sections (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, name text,
    class_id uuid, program_id uuid, class_teacher_id uuid);
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
    user_id uuid NOT NULL, employment_status text NOT NULL DEFAULT 'active',
    deleted_at timestamptz, termination_date date, resignation_date date, contract_end_date date);
  INSERT INTO public.classes VALUES ('${uid(10)}', '${TENANT}', '${SCHOOL}');
  INSERT INTO public.programs VALUES ('${uid(11)}', '${TENANT}', '${SCHOOL}');
`;

async function freshDb() {
  const db = new PGlite();
  await db.exec(baseSchema);
  await db.exec(await readFile(migration, 'utf8'));
  return db;
}

async function staff(db, n, over = {}) {
  const row = { id: uid(n), tenant_id: TENANT, organization_id: SCHOOL, user_id: uid(n + 500), ...over };
  const keys = Object.keys(row);
  await db.query(
    `INSERT INTO public.staff (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(row),
  );
  return row;
}

const section = (db, n, teacher, parent = [uid(10), null]) =>
  db.query(
    'INSERT INTO public.class_sections (id, tenant_id, class_id, program_id, class_teacher_id) VALUES ($1, $2, $3, $4, $5)',
    [uid(n), TENANT, ...parent, teacher],
  );
const assign = (db, n, teacher) =>
  db.query('UPDATE public.class_sections SET class_teacher_id = $2 WHERE id = $1', [uid(n), teacher]);
const refused = (work) => assert.rejects(work, /class_sections_class_teacher_scope/);

test('FR-001.e: a live staff member of the school is admitted, by staff or account id, through class or programme', async () => {
  const db = await freshDb();
  const own = await staff(db, 100);
  await section(db, 20, own.id);
  await section(db, 21, own.user_id, [null, uid(11)]);
  await section(db, 22, null);
  await assign(db, 22, own.id);
  await assign(db, 22, null);
  await db.close();
});

test('FR-001.e: staff of a sibling school or another tenant are refused on insert and update', async () => {
  const db = await freshDb();
  const sibling = await staff(db, 101, { organization_id: SIBLING });
  const foreign = await staff(db, 102, { tenant_id: OTHER_TENANT });
  await section(db, 20, null);
  for (const value of [sibling.id, sibling.user_id, foreign.id, foreign.user_id, uid(999)]) {
    await refused(section(db, 21, value));
    await refused(assign(db, 20, value));
  }
  await db.close();
});

test('FR-001.e: removed or ended staff are refused, and a section with no school takes no teacher', async () => {
  const db = await freshDb();
  const ended = [
    { deleted_at: '2020-01-01' },
    { employment_status: 'terminated' },
    { termination_date: '2020-01-01' },
    { resignation_date: '2020-01-01' },
    { contract_end_date: '2020-01-01' },
  ];
  await section(db, 20, null);
  for (const [i, over] of ended.entries()) await refused(assign(db, 20, (await staff(db, 110 + i, over)).id));
  const own = await staff(db, 100);
  await refused(section(db, 21, own.id, [null, null]));
  await db.close();
});

test('FR-001.e: an unchanged class teacher is not re-judged', async () => {
  const db = await freshDb();
  const own = await staff(db, 100);
  await section(db, 20, own.id);
  await db.query("UPDATE public.staff SET employment_status = 'terminated' WHERE id = $1", [own.id]);
  await db.query("UPDATE public.class_sections SET name = 'x', class_teacher_id = class_teacher_id WHERE id = $1", [uid(20)]);
  await db.close();
});
