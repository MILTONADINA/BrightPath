import assert from 'node:assert/strict';
import { open, ids, context, approvers, source } from './module-build-boarding-people-row-support.mjs';
const { HrStaffAssignmentsService } = source('staff/hr-staff-assignments.service.ts');
const f = await open();
const ref = (n) => `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
try {
  const employment = ref(1), department = ref(2), year = ref(3), grade = ref(4);
  const classId = ref(5), subject = ref(6), subjectAssignment = ref(7);
  await f.db.query(`INSERT INTO public.hr_employments
    (id, tenant_id, organization_id, staff_id, status, effective_from, current_version, intent_id, created_by)
    VALUES ($1, $2, $3, $4, 'active', '2026-01-01', 1, $5, $6)`,
    [employment, ids.tenant, ids.school, ids.staff, ref(10), ids.actor]);
  await f.db.query(`INSERT INTO public.departments (id, tenant_id, organization_id, school_id, name, is_active)
    VALUES ($1, $2, $3, $3, 'Proof department', true)`, [department, ids.tenant, ids.school]);
  await f.db.query(`INSERT INTO public.staff_departments (tenant_id, staff_id, department_id, joined_at)
    VALUES ($1, $2, $3, '2026-01-01')`, [ids.tenant, ids.staff, department]);
  await f.db.query(`INSERT INTO public.academic_years (id, tenant_id, name, start_date, end_date, status)
    VALUES ($1, $2, 'Proof year', '2026-01-01', '2026-12-31', 'active')`, [year, ids.tenant]);
  await f.db.query(`INSERT INTO public.grade_levels (id, tenant_id, organization_id, name, code, level, education_level)
    VALUES ($1, $2, $3, 'Proof grade', 'PG', 1, 'primary')`, [grade, ids.tenant, ids.school]);
  await f.db.query(`INSERT INTO public.classes (id, tenant_id, organization_id, academic_year_id, grade_level_id, name, class_teacher_id)
    VALUES ($1, $2, $3, $4, $5, 'Proof class', $6)`, [classId, ids.tenant, ids.school, year, grade, ids.staff]);
  await f.db.query(`INSERT INTO public.subjects (id, tenant_id, name, code)
    VALUES ($1, $2, 'Proof subject', 'PS')`, [subject, ids.tenant]);
  await f.db.query(`INSERT INTO public.subject_assignments (id, tenant_id, class_id, subject_id, teacher_user_id, academic_year_id)
    VALUES ($1, $2, $3, $4, $5, $6)`, [subjectAssignment, ids.tenant, classId, subject, ids.subject, year]);
  const service = new HrStaffAssignmentsService(f.prisma, approvers);
  const input = {
    action: 'ISSUE', prior_id: null, intent_id: ref(100), employment_id: employment,
    kind: 'department', target_id: department, effective_from: new Date('2026-01-01'), effective_to: null,
    reason: 'Recorded employment assignment', evidence_ref: 'paper-1', evidence_provenance: 'School recorded nomination',
  };
  await assert.rejects(new HrStaffAssignmentsService(f.prisma).append(context, input),
    (error) => error.response.code === 'ASSIGNMENT_NAMED_APPROVER_REQUIRED');
  await assert.rejects(service.append({ ...context, actorId: ids.subject }, input),
    (error) => error.response.code === 'ASSIGNMENT_SELF_APPROVAL_REFUSED');
  await assert.rejects(service.append(context, { ...input, kind: 'job' }),
    (error) => error.response.code === 'HR_ASSIGNMENT_TARGET_NOT_AVAILABLE');
  const first = await service.append(context, input);
  const where = { tenant_id: ids.tenant, organization_id: ids.school };
  const retained = await f.prisma.hr_staff_assignments.findFirst({ where: { ...where, id: first.id } });
  assert.equal(retained.decision_request.evidence_provenance, input.evidence_provenance);
  assert.deepEqual(await service.append(context, input), first);
  await assert.rejects(service.append(context, { ...input, intent_id: ref(101) }), /Conflict/);
  const second = await service.append(context, { ...input, action: 'CORRECT', prior_id: first.id,
    intent_id: ref(102), effective_from: new Date('2026-03-01'), reason: 'Corrected effective window' });
  const revoke = { ...input, action: 'REVOKE', prior_id: second.id, intent_id: ref(103), effective_from: new Date('2026-04-01'), reason: 'Duty ended' };
  const ending = await service.append(context, revoke);
  assert.deepEqual(await service.append(context, revoke), ending);
  assert.deepEqual(await f.prisma.hr_staff_assignments.findFirst({ where: { ...where, id: first.id } }), retained);
  const live = (date) => f.prisma.hr_staff_assignments.findMany({
    where: { ...where, employment_id: employment, kind: 'department', effective_from: { lte: date },
      OR: [{ effective_to: null }, { effective_to: { gt: date } }], endings: { none: { effective_at: { lte: date } } } }, select: { id: true },
  });
  assert.deepEqual(await live(new Date('2026-02-01')), [{ id: first.id }]);
  assert.deepEqual(await live(new Date('2026-03-01')), [{ id: second.id }]);
  assert.deepEqual(await live(new Date('2026-04-01')), []);
  await f.db.query(`INSERT INTO public.hr_exit_transitions
    (tenant_id, organization_id, employment_id, intent_id, effective_at, state, reason, actor_id)
    VALUES ($1, $2, $3, $4, '2026-06-01', 'scheduled', 'Recorded exit', $5)`,
    [ids.tenant, ids.school, employment, ref(104), ids.actor]);
  await assert.rejects(service.append(context, { ...input, kind: 'class', target_id: classId, intent_id: ref(105) }), /Conflict/);
  const classRow = await service.append(context, { ...input, kind: 'class', target_id: classId, intent_id: ref(106), effective_to: new Date('2026-06-01') });
  await service.append(context, { ...input, kind: 'subject', target_id: subjectAssignment, intent_id: ref(107), effective_to: new Date('2026-06-01') });
  await assert.rejects(service.append(context, { ...input, kind: 'subject', target_id: subject, intent_id: ref(108), effective_to: new Date('2026-06-01') }),
    (error) => error.response.code === 'HR_ASSIGNMENT_TARGET_NOT_AVAILABLE');
  const changedTarget = await service.append(context, { ...input, action: 'CORRECT', prior_id: classRow.id,
    intent_id: ref(109), effective_from: new Date('2026-04-01'), effective_to: new Date('2026-06-01') });
  assert.equal(changedTarget.prior_id, classRow.id);
  assert.equal(changedTarget.kind, 'department');
  assert.deepEqual(await f.prisma.hr_staff_assignments.findFirst({ where: { ...where, id: classRow.id } }), classRow);
  const counts = await f.db.query(`SELECT
    (SELECT count(*)::int FROM public.hr_staff_assignments) AS assignments,
    (SELECT count(*)::int FROM public.hr_staff_assignment_endings) AS endings,
    (SELECT count(*)::int FROM public.audit_logs WHERE action LIKE 'employment.assignment.%') AS audits,
    (SELECT count(*)::int FROM public.user_roles) AS grants,
    (SELECT count(*)::int FROM public.staff_departments) AS department_links,
    (SELECT count(*)::int FROM public.subject_assignments) AS academic_links`);
  assert.deepEqual(counts.rows, [{ assignments: 5, endings: 3, audits: 6, grants: 0, department_links: 1, academic_links: 1 }]);
  await assert.rejects(f.db.query('UPDATE public.hr_staff_assignments SET kind=$2 WHERE id=$1', [first.id, 'changed']), /append-only/);
  await assert.rejects(f.db.query('DELETE FROM public.hr_staff_assignment_endings WHERE assignment_id=$1', [first.id]), /append-only/);
  await assert.rejects(f.db.query('TRUNCATE public.hr_staff_assignment_endings'), /append-only/);
  await f.db.exec('SET ROLE authenticated');
  await assert.rejects(f.db.query('SELECT id FROM public.hr_staff_assignment_endings'), /permission denied/);
  await f.db.exec('RESET ROLE');
  console.log('J164 REAL_PRISMA_PGLITE assignments=5 endings=3 audits=6 grants=0 targets=department,class,subject target-correction=appended exit=bounded history=retained RLS=closed');
} finally { await f.close(); }
