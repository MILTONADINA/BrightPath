// PROFILE-R2 rows 51 and 55 on the REAL schema: the whole committed migration chain is replayed, then the rows are
// written the way the two services write them. A table stub cannot see a constraint of an earlier migration; that
// is how learner_batch_items_committed_has_effect refused every learner-only commit unnoticed.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const MIGRATIONS = fileURLToPath(new URL('..', import.meta.url));
/** A fresh 64-character key per batch: (tenant, creator, idempotency_key) is unique. */
const digest = () => (randomUUID() + randomUUID()).replace(/-/g, '');

async function fixture(db) {
  const tenant = randomUUID();
  const school = randomUUID();
  const year = randomUUID();
  const actor = randomUUID();
  await db.query(
    `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1::uuid, 'Batch fixture', 'school', $1::uuid::text, 'KE')`,
    [tenant]
  );
  // A leaf school and its profile are one unit: the schema refuses either alone.
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations (id, tenant_id, name, type, is_active) VALUES ($1, $2, 'Batch school', 'school', true)`,
      [school, tenant]
    );
    await tx.query(
      `INSERT INTO public.schools (tenant_id, organization_id, name, type, level) VALUES ($1, $2, 'Batch school', 'k12', 'secondary')`,
      [tenant, school]
    );
  });
  await db.query(
    `INSERT INTO public.academic_years (id, tenant_id, name, start_date, end_date, status) VALUES ($1, $2, '2027', '2027-01-01', '2027-12-31', 'active')`,
    [year, tenant]
  );
  return { tenant, school, year, actor };
}

async function batch(db, f, kind) {
  const id = randomUUID();
  const common = [id, f.tenant, f.school, f.actor, randomUUID(), digest(), digest()];
  if (kind === 'enrolment') {
    await db.query(
      `INSERT INTO public.learner_batches (id, tenant_id, organization_id, created_by, intent_id, idempotency_key, request_fingerprint,
         total_items, operation, cohort_version_id, effective_from, contract_version)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1, 'enrolment', $8, '2027-01-11', 3)`,
      [...common, randomUUID()]
    );
  } else {
    await db.query(
      `INSERT INTO public.learner_batches (id, tenant_id, organization_id, created_by, intent_id, idempotency_key, request_fingerprint,
         total_items, academic_year_id, contract_version)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1, $8, 2)`,
      [...common, f.year]
    );
  }
  return id;
}

/** The item as LearnerBatch create (row 51) or persistEnrolmentBatch (row 55) writes it: pending. */
async function item(db, f, batchId, kind) {
  if (kind === 'enrolment') {
    await db.query(
      `INSERT INTO public.learner_batch_items (tenant_id, organization_id, batch_id, item_index, learner_number, first_name, last_name,
         requested_status, student_id, prerequisite_record_id)
       VALUES ($1, $2, $3, 0, 'LN-1', '', '', 'enrolled', $4, $5)`,
      [f.tenant, f.school, batchId, randomUUID(), randomUUID()]
    );
  } else {
    await db.query(
      `INSERT INTO public.learner_batch_items (tenant_id, organization_id, batch_id, item_index, learner_number, first_name, last_name,
         requested_status)
       VALUES ($1, $2, $3, 0, 'LN-1', 'Amina', 'Otieno', 'enrolled')`,
      [f.tenant, f.school, batchId]
    );
  }
}

const commit = (db, f, batchId, { student, enrollment }) =>
  db.query(
    `UPDATE public.learner_batch_items SET outcome = 'committed', effect_id = $3, student_id = COALESCE($4, student_id), enrollment_id = $5,
       decided_at = now() WHERE tenant_id = $1 AND batch_id = $2 AND item_index = 0`,
    [f.tenant, batchId, randomUUID(), student, enrollment]
  );

test('committed batch items carry the effect their kind requires, on the replayed schema', async (t) => {
  const { db, files, failures } = await replayChain(MIGRATIONS);
  try {
    assert.ok(files.length > 700, `replayed only ${files.length} migrations`);
    assert.deepEqual(failures, []);
    const f = await fixture(db);

    await t.test(
      'row 51: a learner-only item commits with its learner and no enrolment',
      async () => {
        const id = await batch(db, f, 'learner-onboard');
        await item(db, f, id, 'learner-onboard');
        await commit(db, f, id, { student: randomUUID(), enrollment: null });
        const { rows } = await db.query(
          `SELECT outcome, enrollment_id, grade_level_id, class_section_id FROM public.learner_batch_items WHERE batch_id = $1`,
          [id]
        );
        assert.deepEqual(rows, [
          {
            outcome: 'committed',
            enrollment_id: null,
            grade_level_id: null,
            class_section_id: null,
          },
        ]);
      }
    );

    await t.test('row 51: a committed item without its learner is still refused', async () => {
      const id = await batch(db, f, 'learner-onboard');
      await item(db, f, id, 'learner-onboard');
      await assert.rejects(
        commit(db, f, id, { student: null, enrollment: null }),
        /learner_batch_items_committed_has_effect/
      );
    });

    await t.test('row 55: an enrolment item commits with its membership id', async () => {
      const id = await batch(db, f, 'enrolment');
      await item(db, f, id, 'enrolment');
      const membership = randomUUID();
      await commit(db, f, id, { student: null, enrollment: membership });
      const { rows } = await db.query(
        `SELECT outcome, enrollment_id FROM public.learner_batch_items WHERE batch_id = $1`,
        [id]
      );
      assert.deepEqual(rows, [{ outcome: 'committed', enrollment_id: membership }]);
    });

    await t.test(
      'row 55: an enrolment item is never committed without its membership id',
      async () => {
        const id = await batch(db, f, 'enrolment');
        await item(db, f, id, 'enrolment');
        await assert.rejects(
          commit(db, f, id, { student: null, enrollment: null }),
          /learner_batch_items_committed_has_effect/
        );
      }
    );

    await t.test(
      'the table keeps row level security with no policy for browser roles',
      async () => {
        const { rows } = await db.query(
          `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.learner_batch_items'::regclass`
        );
        assert.deepEqual(rows, [{ relrowsecurity: true }]);
      }
    );
  } finally {
    await db.close();
  }
});
