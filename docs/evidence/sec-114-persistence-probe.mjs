// SEC-114 storage compatibility probe, not a canonical backend receipt.
// Replays the whole committed chain in process; never connects to a server.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const migrations = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const tenant = '11111111-1111-4111-8111-111111111111';
const school = '22222222-2222-4222-8222-222222222222';
const year = '44444444-4444-4444-8444-444444444444';
const actor = '88888888-8888-4888-8888-888888888888';
const { db, files, failures } = await replayChain(migrations);
try {
  assert.ok(files.length > 700, 'a partial migration corpus proves nothing');
  assert.deepEqual(failures, []);
  console.log(`SEC114 PGlite replay PASS: ${files.length} migrations, ${failures.length} failures`);
  await db.query(
    `INSERT INTO public.tenants (id, name, type, slug, country_code)
     VALUES ($1, 'SEC114 fixture', 'school', 'sec114-fixture', 'KE')`,
    [tenant],
  );
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations (id, tenant_id, name, type)
       VALUES ($1, $2, 'SEC114 school', 'school')`,
      [school, tenant],
    );
    await tx.query(
      `INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
       VALUES ($1, $2, 'SEC114 school', 'k12', 'secondary')`,
      [tenant, school],
    );
  });
  await db.query(
    `INSERT INTO public.academic_years (id, tenant_id, name, start_date, end_date, status)
     VALUES ($1, $2, '2027', '2027-01-01', '2027-12-31', 'active')`,
    [year, tenant],
  );
  await db.query(
    `INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
     VALUES ($1, $2, 'sec114@example.test', 'Test', 'Actor')`,
    [actor, tenant],
  );
  for (const learnerOnly of [false, true]) {
    const { rows: [batch] } = await db.query(
      `INSERT INTO public.learner_batches
         (tenant_id, organization_id, academic_year_id, created_by, intent_id,
          idempotency_key, request_fingerprint, total_items, pending_count, contract_version)
       VALUES ($1, $2, $3, $4, gen_random_uuid(), $5, 'fixture', 1, 1, 2)
       RETURNING id`,
      [tenant, school, year, actor, learnerOnly ? 'idem-0001' : 'idem-0002'],
    );
    await db.query(
      `INSERT INTO public.learner_batch_items
         (tenant_id, organization_id, batch_id, item_index, learner_number, first_name, last_name, requested_status)
       VALUES ($1, $2, $3, 0, 'LN-0', 'Test', 'Learner', 'enrolled')`,
      [tenant, school, batch.id],
    );
    // Same fields as recordLearnerBatchItemOutcome for the new refusal branch.
    await db.transaction(async (tx) => {
      await tx.exec('SET LOCAL ROLE service_role');
      const updated = await tx.query(
        `UPDATE public.learner_batch_items SET outcome = 'rejected',
           error_code = 'ENROLMENT.BATCH.TARGET_INVALID', policy_version = $4,
           capacity_snapshot = NULL, effect_id = NULL, student_id = NULL, enrollment_id = NULL,
           decided_at = now(), updated_at = now()
         WHERE tenant_id = $1 AND organization_id = $2 AND batch_id = $3
           AND item_index = 0 AND outcome = 'pending' RETURNING item_index`,
        [tenant, school, batch.id, learnerOnly ? 'learner-only:v2' : 'enrolment-capacity-recount:v1'],
      );
      assert.equal(updated.rows.length, 1);
      await tx.query(
        `UPDATE public.learner_batches SET pending_count = pending_count - 1,
           rejected_count = rejected_count + 1, next_item_index = 1, updated_at = now()
         WHERE tenant_id = $1 AND organization_id = $2 AND id = $3`,
        [tenant, school, batch.id],
      );
      await tx.query(
        `INSERT INTO public.audit_logs
           (tenant_id, school_id, user_id, action, resource_type, resource_id, status, changes)
         VALUES ($1, $2, $3, 'learner_batch.committed_item', 'learner_batch', $4, 'success', $5)`,
        [tenant, school, actor, batch.id, JSON.stringify({
          item_index: 0, outcome: 'rejected', error_code: 'ENROLMENT.BATCH.TARGET_INVALID', effect_id: null,
        })],
      );
    });
    const { rows } = await db.query(
      `SELECT i.outcome, i.error_code, i.student_id, i.enrollment_id, i.effect_id,
              b.pending_count, b.rejected_count
         FROM public.learner_batch_items i JOIN public.learner_batches b ON b.id = i.batch_id
        WHERE i.tenant_id = $1 AND i.organization_id = $2 AND i.batch_id = $3`,
      [tenant, school, batch.id],
    );
    assert.deepEqual(rows, [{
      outcome: 'rejected', error_code: 'ENROLMENT.BATCH.TARGET_INVALID', student_id: null,
      enrollment_id: null, effect_id: null, pending_count: 0, rejected_count: 1,
    }]);
    assert.equal((await db.query(
      'SELECT count(*)::int AS n FROM public.audit_logs WHERE tenant_id = $1 AND resource_id = $2',
      [tenant, batch.id],
    )).rows[0].n, 1);
    console.log(`SEC114 PGlite refusal PASS: learnerOnly=${learnerOnly}, item + counter + audit persisted as service_role`);
  }
} finally {
  await db.close();
}
