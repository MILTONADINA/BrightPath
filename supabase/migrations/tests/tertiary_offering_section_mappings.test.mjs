// Run: node --test supabase/migrations/tests/tertiary_offering_section_mappings.test.mjs
// Applies the real feature-89 FR-021 mapping migration to in-process Postgres
// (PGlite) over the columns it references, and proves what the database refuses.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATION = join(here, '..', '20261229225700_tertiary_offering_section_mappings.sql');
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [TENANT, OTHER, ORG, OFFERING, SECTION, FOREIGN, ACTOR] = [1, 2, 3, 4, 5, 6, 7].map(uuid);

const BASE = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY);
  CREATE TABLE public.course_offerings (id uuid PRIMARY KEY);
  CREATE TABLE public.class_sections (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
  INSERT INTO public.tenants VALUES ('${TENANT}'), ('${OTHER}');
  INSERT INTO public.organizations VALUES ('${ORG}');
  INSERT INTO public.course_offerings VALUES ('${OFFERING}');
  INSERT INTO public.class_sections VALUES ('${SECTION}', '${TENANT}'), ('${FOREIGN}', '${OTHER}');
`;

const insert = (db, intent, section = SECTION) =>
  db.query(
    `INSERT INTO public.tertiary_offering_section_mappings
       (tenant_id, organization_id, offering_id, class_section_id, created_by, intent_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [TENANT, ORG, OFFERING, section, ACTOR, intent]
  );

test('the offering-to-section mapping migration', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(BASE);
  const sql = await readFile(MIGRATION, 'utf8');
  await db.exec(sql);

  await t.test('applies a second time', () => db.exec(sql));

  await t.test("refuses another tenant's class section", () =>
    assert.rejects(insert(db, 'intent-foreign', FOREIGN), { code: '23503' })
  );

  await t.test('refuses a second mapping in force for a pair', async () => {
    await insert(db, 'intent-1');
    await assert.rejects(insert(db, 'intent-2'), { code: '23505' });
  });

  await t.test('refuses an end without all three end facts', () =>
    assert.rejects(
      db.query('UPDATE public.tertiary_offering_section_mappings SET ended_at = now()'),
      {
        code: '23514',
      }
    )
  );

  await t.test('lets an ended pair be mapped again', async () => {
    await db.query(
      `UPDATE public.tertiary_offering_section_mappings
          SET ended_at = now(), ended_by = $1, end_intent_id = 'end-1'`,
      [ACTOR]
    );
    await insert(db, 'intent-3');
  });

  await t.test('has row security on', async () => {
    const { rows } = await db.query(
      `SELECT relrowsecurity FROM pg_class WHERE relname = 'tertiary_offering_section_mappings'`
    );
    assert.equal(rows[0].relrowsecurity, true);
  });
});
