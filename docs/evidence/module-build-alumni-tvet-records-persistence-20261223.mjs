// J161/J085 in-process persistence proof on the replayed migration chain.
// No hosted service, Docker or shared stack.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const root = resolve(import.meta.dirname, '../..');
const require = createRequire(resolve(root, 'backend/package.json'));
require('ts-node').register({ transpileOnly: true, project: resolve(root, 'backend/tsconfig.json') });
const source = (path) => require(resolve(root, 'backend/src/tvet', path));
const { submitProducerRequest, reviewProducerRequest } = source('competency/tvet-producer-submission.helper.ts');
const { loadTvetAssessorContext } = source('competency/tvet-competency-attempts.helper.ts');
const { listTvetPlacements } = source('tvet-placement-list.helper.ts');

const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
console.log(`REPLAY files=${files.length} failures=${failures.length}`);
for (const failure of failures) console.log(`REPLAY FAILURE ${failure.file}: ${failure.error}`);
try {
  assert.equal(failures.length, 0, 'Every migration must replay for this persistence proof');
  const insert = (table, row) => db.query(
    `INSERT INTO public.${table} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map((_, i) => `$${i + 1}`).join(',')})`,
    Object.values(row),
  );
  const tenant_id = id(1);
  const organization_id = id(2);
  await insert('tenants', { id: tenant_id, name: 'Synthetic institution', type: 'school', slug: 'records-proof', country_code: 'KE' });
  await db.exec('BEGIN');
  await insert('organizations', { id: organization_id, tenant_id, name: 'Synthetic school', type: 'school' });
  await insert('schools', { id: id(16), tenant_id, organization_id, name: 'Synthetic school', type: 'tvet' });
  await db.exec('COMMIT');
  // 3 reviewer, 4 drafter, 5 assessor
  for (const n of [3, 4, 5]) await insert('users', { id: id(n), tenant_id, email: `records-${n}@example.invalid`, first_name: 'Synthetic', last_name: 'Person' });
  await insert('programs', { id: id(6), tenant_id, organization_id, program_code: 'P1', program_name: 'Synthetic programme', program_type: 'tvet', duration_years: 1 });
  await insert('staff', { id: id(7), tenant_id, organization_id, user_id: id(5), staff_number: 'S1', employee_type: 'teaching', designation: 'Trainer', gender: 'female', phone: '+254700000000', hire_date: '2025-01-01' });
  await insert('students', { id: id(8), tenant_id, organization_id, admission_number: 'A1', first_name: 'Synthetic', last_name: 'Learner' });
  await insert('student_program_enrollments', { id: id(9), tenant_id, student_id: id(8), program_id: id(6), admission_year: 2026, expected_completion_year: 2027, registration_number: 'R1' });
  await insert('industry_attachments', { id: id(10), tenant_id, student_id: id(8), enrollment_id: id(9), company_name: 'Partner', start_date: '2026-03-01', end_date: '2026-05-01' });
  await insert('industry_partners', { id: id(11), tenant_id, company_name: 'Partner' });

  const run = async (sql) => (await db.query(sql.text, sql.values)).rows;
  const tx = {
    $queryRaw: run,
    $executeRaw: async (sql) => (await db.query(sql.text, sql.values)).affectedRows ?? 0,
    audit_logs: { create: async ({ data }) => (await db.query(
      `INSERT INTO public.audit_logs(tenant_id,school_id,user_id,action,resource_type,resource_id,changes,status)
       VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8) RETURNING id`,
      [data.tenant_id, data.school_id, data.user_id, data.action, data.resource_type, data.resource_id, JSON.stringify(data.changes), data.status])).rows[0] },
  };
  const store = { $transaction: async (work) => {
    await db.exec('BEGIN');
    try { const result = await work(tx); await db.exec('COMMIT'); return result; }
    catch (error) { await db.exec('ROLLBACK'); throw error; }
  } };
  const drafter = { tenantId: tenant_id, organizationId: organization_id, actorId: id(4) };
  const reviewer = { ...drafter, actorId: id(3) };
  const approvers = { isNamedApprover: async () => true };
  const common = { authorId: id(4), reason: 'Source seen', evidenceRef: 'source-1', effectiveFrom: new Date('2026-01-01T00:00:00Z'), effectiveUntil: null };
  const publish = async (family, input, reviewId) => {
    await submitProducerRequest(store, drafter, { family, input });
    const review = { intentId: reviewId, submissionId: input.intentId, decision: 'approve', reason: 'Checked', evidenceRef: 'review-1' };
    const first = await reviewProducerRequest(store, reviewer, review, approvers);
    assert.deepEqual(await reviewProducerRequest(store, reviewer, review, approvers), first);
  };
  // The reader's two Prisma model calls, answered by the same database.
  const prisma = {
    $queryRaw: run,
    competency_assessor_qualifications: { findMany: async ({ where }) => (await db.query(
      'SELECT * FROM public.competency_assessor_qualifications WHERE tenant_id=$1 AND organization_id=$2 AND staff_id=$3',
      [where.tenant_id, where.organization_id, where.staff_id])).rows },
    tvet_unit_instructor_assignments: { findFirst: async () => null },
    attachment_placements: { findMany: async () => [] },
  };
  const held = async (at) => (await loadTvetAssessorContext(prisma, drafter, id(7), 'unit-1', new Date(at))).qualifications.length;

  await db.exec('SET ROLE service_role');
  await publish('competency_assessor_qualifications', { ...common, intentId: id(20), action: 'grant', staffId: id(7), ruleVersionId: null, unitKey: 'unit-1', external: false }, id(21));
  assert.equal(await held('2026-06-01'), 1);
  await publish('competency_assessor_qualifications', { ...common, intentId: id(22), action: 'withdraw', qualificationId: id(20), effectiveFrom: new Date('2026-04-01T00:00:00Z') }, id(23));
  assert.equal(await held('2026-03-01'), 1);
  assert.equal(await held('2026-06-01'), 0);
  console.log('PASS J161 service_role grant and withdrawal persisted through request and review, exact replay, read at two instants');

  await publish('placement_records', { ...common, intentId: id(30), attachmentId: id(10), partnerId: id(11), baseVersion: 0, withdrawn: false }, id(31));
  const listed = await listTvetPlacements(prisma, tenant_id, undefined, { limit: 1 }, undefined, new Date('2026-06-01'));
  assert.deepEqual(listed.data.map((row) => [row.id, row.industry_partners.company_name, row.students.last_name]), [[id(10), 'Partner', 'Learner']]);
  const scoped = { userId: id(3), organizationScope: { tenantWide: false, organizationIds: [organization_id] } };
  assert.equal((await listTvetPlacements(prisma, tenant_id, 'pending', undefined, scoped, new Date('2026-06-01'))).data.length, 1);
  console.log('PASS J085 service_role published version persisted and listed from the attachment, tenant wide and school scoped');

  for (const [table, column] of [
    ['competency_assessor_qualification_withdrawals', 'reason'],
    ['tvet_placement_record_versions', 'reason'],
  ]) {
    for (const sql of [`UPDATE public.${table} SET ${column}=${column}`, `DELETE FROM public.${table}`, `TRUNCATE public.${table}`])
      await assert.rejects(db.query(sql), /permission denied/);
  }
  await db.exec('RESET ROLE');
  for (const table of ['competency_assessor_qualification_withdrawals', 'tvet_placement_record_versions']) {
    for (const sql of [`UPDATE public.${table} SET reason=reason`, `DELETE FROM public.${table}`, `TRUNCATE public.${table}`])
      await assert.rejects(db.query(sql), /TVET_PRODUCER_HISTORY_APPEND_ONLY/);
    const flags = (await db.query(`SELECT c.relrowsecurity AS rls,
      has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS anon,
      has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS authenticated,
      has_table_privilege('service_role', c.oid, 'UPDATE,DELETE,TRUNCATE') AS rewrite
      FROM pg_class c WHERE c.oid=$1::regclass`, [`public.${table}`])).rows[0];
    assert.deepEqual(flags, { rls: true, anon: false, authenticated: false, rewrite: false }, table);
  }
  console.log('PASS guards: update/delete/truncate refused, RLS on, client roles granted nothing, service_role cannot rewrite');
  await assert.rejects(db.query('DELETE FROM public.industry_partners WHERE id=$1', [id(11)]), /tvet_placement_record_versions/);
  console.log('PASS J085 the database refuses deleting a partner that a record version names');
} finally {
  await db.close();
}
