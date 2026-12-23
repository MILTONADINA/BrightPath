import assert from 'node:assert/strict';
import { open, ids, context, approvers, source } from './module-build-boarding-people-row-support.mjs';
const { BoardingPlacementAssignmentsService } = source('boarding/boarding-placement-assignments.service.ts');
const { liveBoardingAssignmentWhere } = source('boarding/assignment-lifecycle.helper.ts');
const f = await open();
try {
  const service = new BoardingPlacementAssignmentsService(f.prisma, approvers);
  const input = {
    action: 'ISSUE', prior_id: null, intent_id: '60000000-0000-4000-8000-000000000001',
    dormitory_id: ids.dorm, staff_user_id: ids.subject, capability: 'BOARDING_PLACE',
    effective_from: new Date('2026-01-01'), effective_to: null,
    reason: 'School named placement duty', evidence_ref: 'paper-1',
    evidence_provenance: 'Nomination recorded by school',
  };
  await assert.rejects(new BoardingPlacementAssignmentsService(f.prisma).append(context, input),
    (error) => error.response.code === 'ASSIGNMENT_NAMED_APPROVER_REQUIRED');
  await assert.rejects(service.append({ ...context, actorId: ids.subject }, input),
    (error) => error.response.code === 'ASSIGNMENT_SELF_APPROVAL_REFUSED');
  const row = await service.append(context, input);
  const retained = await f.prisma.boarding_placement_assignments.findFirst({ where: { id: row.id, tenant_id: ids.tenant, organization_id: ids.school } });
  assert.equal(retained.decision_request.evidence_ref, 'paper-1');
  assert.equal(retained.decision_request.evidence_provenance, input.evidence_provenance);
  assert.deepEqual(await service.append(context, input), row);
  await assert.rejects(service.append(context, { ...input, intent_id: '60000000-0000-4000-8000-000000000002' }), /Conflict/);
  const boundary = new Date('2026-06-01');
  const corrected = await service.append(context, { ...input, action: 'CORRECT', prior_id: row.id,
    intent_id: '60000000-0000-4000-8000-000000000003', effective_from: boundary, reason: 'Corrected duty window' });
  assert.deepEqual(await f.prisma.boarding_placement_assignments.findFirst({ where: { id: row.id, tenant_id: ids.tenant, organization_id: ids.school } }), retained);
  const live = (at) => f.prisma.boarding_placement_assignments.findMany({
    where: { tenant_id: ids.tenant, organization_id: ids.school, staff_user_id: ids.subject, ...liveBoardingAssignmentWhere(at) },
    select: { id: true },
  });
  assert.deepEqual(await live(new Date('2026-05-31')), [{ id: row.id }]);
  assert.deepEqual(await live(boundary), [{ id: corrected.id }]);
  await service.append(context, { ...input, action: 'REVOKE', prior_id: corrected.id,
    intent_id: '60000000-0000-4000-8000-000000000004', effective_from: new Date('2026-07-01'), reason: 'Duty ended' });
  assert.deepEqual(await live(new Date('2026-07-01')), []);
  const counts = await f.db.query(`SELECT
    (SELECT count(*)::int FROM public.boarding_placement_assignments) AS assignments,
    (SELECT count(*)::int FROM public.boarding_placement_assignment_endings) AS endings,
    (SELECT count(*)::int FROM public.audit_logs WHERE action LIKE 'boarding.placement.assignment.%') AS audits`);
  assert.deepEqual(counts.rows, [{ assignments: 2, endings: 2, audits: 3 }]);
  await assert.rejects(f.db.query('UPDATE public.boarding_placement_assignments SET revoked_at=now() WHERE id=$1', [row.id]), /append-only/);
  await assert.rejects(f.db.query('DELETE FROM public.boarding_placement_assignment_endings WHERE assignment_id=$1', [row.id]), /append-only/);
  await assert.rejects(f.db.query('TRUNCATE public.boarding_placement_assignment_endings'), /append-only/);
  await assert.rejects(f.db.query(`INSERT INTO public.boarding_placement_assignment_endings
    (tenant_id, organization_id, assignment_id, effective_at, actor_id, intent_id, decision_request)
    VALUES ($1, $2, $3, now(), $4, $5, '{}')`,
    [ids.tenant, '20000000-0000-4000-8000-000000000002', row.id, ids.actor, '60000000-0000-4000-8000-000000000005']), /foreign key/);
  await f.db.exec('SET ROLE authenticated');
  await assert.rejects(f.db.query('SELECT id FROM public.boarding_placement_assignment_endings'), /permission denied/);
  await f.db.exec('RESET ROLE');
  console.log('J123 REAL_PRISMA_PGLITE assignments=2 endings=2 audits=3 replay=stable correction=retained windows=half-open self-authority=refused RLS=closed scope-FK=closed');
} finally { await f.close(); }