import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL(
  '../20261201152000_learner_batch_placement_optional.sql',
  import.meta.url
);

test('row 51 accepts absent placement, preserves existing rows, retains RLS and indexes school access', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE public.learner_batch_items (
        tenant_id uuid NOT NULL DEFAULT gen_random_uuid(),
        organization_id uuid NOT NULL DEFAULT gen_random_uuid(),
        batch_id uuid NOT NULL DEFAULT gen_random_uuid(),
        item_index integer NOT NULL,
        outcome text NOT NULL DEFAULT 'pending',
        grade_level_id uuid NOT NULL,
        class_section_id uuid NOT NULL
      );
      INSERT INTO public.learner_batch_items (item_index, grade_level_id, class_section_id)
      VALUES (0, gen_random_uuid(), gen_random_uuid());
    `);
    const before = await db.query('SELECT * FROM public.learner_batch_items');
    await db.exec(await readFile(migration, 'utf8'));
    const after = await db.query('SELECT * FROM public.learner_batch_items');
    assert.deepEqual(after.rows, before.rows);
    await db.exec('INSERT INTO public.learner_batch_items (item_index) VALUES (1)');
    const absent = await db.query(
      'SELECT grade_level_id, class_section_id FROM public.learner_batch_items WHERE item_index = 1'
    );
    assert.deepEqual(absent.rows, [{ grade_level_id: null, class_section_id: null }]);
    const rls = await db.query(
      "SELECT relrowsecurity FROM pg_class WHERE oid = 'public.learner_batch_items'::regclass"
    );
    assert.deepEqual(rls.rows, [{ relrowsecurity: true }]);
    const index = await db.query(
      "SELECT indexdef FROM pg_indexes WHERE indexname = 'idx_learner_batch_items_school_outcome'"
    );
    assert.equal(index.rows.length, 1);
    assert.match(
      index.rows[0].indexdef,
      /tenant_id, organization_id, batch_id, outcome, item_index/
    );
  } finally {
    await db.close();
  }
});
