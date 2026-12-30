import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// BM-085 (PROVISIONAL), feature 31 FR-003: a row written from a published
// record changes only by publishing. 20261229203900 puts that under every
// writer of terms, subjects and grade_levels. This proves the database alone:
// no application check is involved.
const migrations = join(dirname(fileURLToPath(import.meta.url)), '..');
const REFUSED = /academic\.derived_row_guard/;

let db;
const ids = {
  tenant: randomUUID(),
  school: randomUUID(),
  year: randomUUID(),
};
const derived = { terms: randomUUID(), subjects: randomUUID(), grade_levels: randomUUID() };
const typed = { terms: randomUUID(), subjects: randomUUID(), grade_levels: randomUUID() };
const tables = Object.keys(derived);

before(async () => {
  const run = await replayChain(migrations);
  assert.deepEqual(run.failures, []);
  db = run.db;
  const { tenant, school, year } = ids;
  await db.exec(`
    BEGIN;
    INSERT INTO public.tenants (id, name, slug, type, country_code)
      VALUES ('${tenant}', 'Guard', 'guard-${tenant}', 'school', 'KE');
    INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES ('${school}', '${tenant}', 'School', 'school');
    INSERT INTO public.schools (tenant_id, organization_id, name, level)
      VALUES ('${tenant}', '${school}', 'School', 'secondary');
    INSERT INTO public.academic_years (id, tenant_id, name, start_date,
        end_date, status)
      VALUES ('${year}', '${tenant}', '2030', '2030-01-01', '2030-12-31',
        'active');
    INSERT INTO public.terms (id, tenant_id, academic_year_id, name, number,
        start_date, end_date, source_calendar_organization_id)
      VALUES
        ('${derived.terms}', '${tenant}', '${year}', 'Published', 1,
         '2030-01-05', '2030-02-20', '${school}'),
        ('${typed.terms}', '${tenant}', '${year}', 'Typed', 2,
         '2030-03-05', '2030-04-20', NULL);
    INSERT INTO public.subjects (id, tenant_id, name, code,
        source_subject_key, source_organization_id)
      VALUES
        ('${derived.subjects}', '${tenant}', 'Published', 'PUB',
         '${randomUUID()}', '${school}'),
        ('${typed.subjects}', '${tenant}', 'Typed', 'TYP', NULL, NULL);
    INSERT INTO public.grade_levels (id, tenant_id, organization_id, name,
        code, level, source_record)
      VALUES
        ('${derived.grade_levels}', '${tenant}', '${school}', 'Published',
         'G1', 1, 'academic_level_structure'),
        ('${typed.grade_levels}', '${tenant}', '${school}', 'Typed',
         'G2', 2, NULL);
    COMMIT;
  `);
});
after(async () => db?.close());

const name = async (table, id) =>
  (await db.query(`SELECT name FROM public.${table} WHERE id = $1`, [id])).rows[0]?.name;

const rename = (table, id, value) =>
  db.query(`UPDATE public.${table} SET name = $1 WHERE id = $2`, [value, id]);

const remove = (table, id) => db.query(`DELETE FROM public.${table} WHERE id = $1`, [id]);

test('an update or delete of a derived row is refused in each table', async () => {
  for (const table of tables) {
    await assert.rejects(rename(table, derived[table], 'By hand'), REFUSED, table);
    await assert.rejects(remove(table, derived[table]), REFUSED, table);
    assert.equal(await name(table, derived[table]), 'Published', table);
  }
});

test('a typed row is updated as before, and an unchanged derived row passes', async () => {
  for (const table of tables) {
    await rename(table, typed[table], 'Renamed');
    assert.equal(await name(table, typed[table]), 'Renamed', table);
    // A bulk writer that sets what the row already holds changes nothing.
    await rename(table, derived[table], 'Published');
  }
});

test('the derivation setting opens the guard for one transaction only', async () => {
  await db.transaction(async (tx) => {
    await tx.query(`SELECT set_config('brightpath.derived_row_writer', 'on', true)`);
    await tx.query(`UPDATE public.terms SET name = 'Republished' WHERE id = $1`, [derived.terms]);
  });
  assert.equal(await name('terms', derived.terms), 'Republished');
  await assert.rejects(rename('terms', derived.terms, 'After'), REFUSED);
});

test('an academic year cannot take a derived term; its school or tenant can', async () => {
  await assert.rejects(
    db.query('DELETE FROM public.academic_years WHERE id = $1', [ids.year]),
    REFUSED
  );
  await db.transaction(async (tx) => {
    await tx.query('DELETE FROM public.schools WHERE organization_id = $1', [ids.school]);
    await tx.query('DELETE FROM public.organizations WHERE id = $1', [ids.school]);
  });
  assert.equal(await name('grade_levels', derived.grade_levels), undefined);
  await db.query('DELETE FROM public.tenants WHERE id = $1', [ids.tenant]);
  assert.equal(await name('terms', derived.terms), undefined);
  assert.equal(await name('subjects', derived.subjects), undefined);
});
