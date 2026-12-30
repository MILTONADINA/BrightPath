import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL('../20261201160000_separate_enrolment_batch.sql', import.meta.url);

test('row 55 expands shared storage without reclassifying legacy receipts; scope index and deny-direct RLS survive', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE public.learner_batches (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
        organization_id uuid NOT NULL, academic_year_id uuid NOT NULL
      );
      CREATE TABLE public.learner_batch_items (tenant_id uuid, organization_id uuid, batch_id uuid);
      ALTER TABLE public.learner_batches ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.learner_batch_items ENABLE ROW LEVEL SECURITY;
      CREATE POLICY batch_deny_direct ON public.learner_batches USING (false) WITH CHECK (false);
      CREATE POLICY item_deny_direct ON public.learner_batch_items USING (false) WITH CHECK (false);
      INSERT INTO public.learner_batches (tenant_id, organization_id, academic_year_id)
        VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid());
    `);
    const before = await db.query(
      'SELECT id, tenant_id, organization_id, academic_year_id FROM public.learner_batches'
    );
    await db.exec(await readFile(migration, 'utf8'));
    assert.deepEqual(
      (
        await db.query(
          'SELECT id, tenant_id, organization_id, academic_year_id FROM public.learner_batches'
        )
      ).rows,
      before.rows
    );
    assert.deepEqual((await db.query('SELECT operation FROM public.learner_batches')).rows, [
      { operation: 'learner-onboard' },
    ]);
    await db.query(
      `INSERT INTO public.learner_batches (tenant_id, organization_id, operation, cohort_version_id, effective_from) VALUES ($1, $2, 'enrolment', $3, '2026-01-02')`,
      [randomUUID(), randomUUID(), randomUUID()]
    );
    await assert.rejects(
      db.exec(
        `INSERT INTO public.learner_batches (tenant_id, organization_id, operation) VALUES (gen_random_uuid(), gen_random_uuid(), 'enrolment')`
      ),
      /learner_batches_operation_check/
    );
    await assert.rejects(
      db.exec(
        `INSERT INTO public.learner_batches (tenant_id, organization_id, operation) VALUES (gen_random_uuid(), gen_random_uuid(), 'learner-onboard')`
      ),
      /learner_batches_operation_check/
    );
    const rls = await db.query(
      "SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('learner_batches', 'learner_batch_items') ORDER BY relname"
    );
    assert.deepEqual(rls.rows, [
      { relname: 'learner_batch_items', relrowsecurity: true },
      { relname: 'learner_batches', relrowsecurity: true },
    ]);
    const policies = await db.query(
      "SELECT policyname, qual, with_check FROM pg_policies WHERE tablename IN ('learner_batches', 'learner_batch_items') ORDER BY policyname"
    );
    assert.deepEqual(policies.rows, [
      { policyname: 'batch_deny_direct', qual: 'false', with_check: 'false' },
      { policyname: 'item_deny_direct', qual: 'false', with_check: 'false' },
    ]);
    const indexes = await db.query(
      "SELECT indexdef FROM pg_indexes WHERE indexname = 'idx_learner_batches_school_operation'"
    );
    assert.equal(indexes.rows.length, 1);
    assert.match(indexes.rows[0].indexdef, /tenant_id, organization_id, operation, id/);
  } finally {
    await db.close();
  }
});

test('canonical single/batch membership trigger recounts after the cohort lock; a full or superseded cohort creates no membership', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE public.academic_cohort_versions (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid, cohort_key uuid, status text, capacity integer);
      CREATE TABLE public.enrolment_memberships (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid, organization_id uuid, cohort_version_id uuid, status text);
    `);
    const source = await readFile(
      new URL('../20261110124411_31_academic_version_intents.sql', import.meta.url),
      'utf8'
    );
    const start = source.indexOf(
      'CREATE OR REPLACE FUNCTION public.enrolment_membership_capacity_guard()'
    );
    const end = source.indexOf('-- 3. Room/resource definitions', start);
    assert.ok(start >= 0 && end > start, 'canonical function and trigger must be present');
    const guard = source.slice(start, end);
    assert.ok(
      guard.indexOf('pg_advisory_xact_lock') < guard.indexOf('SELECT count(*)'),
      'lock precedes recount'
    );
    await db.exec(guard);
    const tenant = randomUUID();
    const school = randomUUID();
    const cohort = randomUUID();
    await db.query(
      "INSERT INTO public.academic_cohort_versions VALUES ($1,$2,$3,$4,'published',1)",
      [cohort, tenant, school, randomUUID()]
    );
    const insert = () =>
      db.query(
        "INSERT INTO public.enrolment_memberships (tenant_id,organization_id,cohort_version_id,status) VALUES ($1,$2,$3,'active')",
        [tenant, school, cohort]
      );
    await insert();
    await assert.rejects(insert(), /academic.cohort_capacity_full/);
    assert.deepEqual(
      (await db.query('SELECT count(*)::integer AS count FROM public.enrolment_memberships')).rows,
      [{ count: 1 }]
    );
    await db.query(
      "UPDATE public.academic_cohort_versions SET status = 'superseded' WHERE id = $1",
      [cohort]
    );
    await assert.rejects(insert(), /academic.cohort_not_current/);
    assert.deepEqual(
      (await db.query('SELECT count(*)::integer AS count FROM public.enrolment_memberships')).rows,
      [{ count: 1 }]
    );
  } finally {
    await db.close();
  }
});
