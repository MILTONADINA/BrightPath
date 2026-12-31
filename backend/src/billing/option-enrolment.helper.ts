import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ACTIVE_ENROLLMENT_STATUSES } from '../students/enrollment-status';
import { Prisma } from '@prisma/client';
import { loadGroup, type Scope, type Tx } from './options-read.helper';
import { validateCatalogue } from './option-draft.helper';
import { check, validateChoice } from './option-rules.helper';
import type { SelectOption } from './options.dto';

export async function checkSelection(tx: Tx, s: Scope, d: SelectOption) {
  const { tenant, school, actor } = s;
  const student = await tx.students.findFirst({
    where: {
      tenant_id: tenant,
      organization_id: school,
      id: d.studentId,
      deleted_at: null,
      current_status: 'active',
      ...(s.own ? { profile_id: actor } : {}),
    },
    select: { profile_id: true },
  });
  if (!student || (!s.own && student.profile_id === actor))
    throw new ForbiddenException('LEARNER_SCOPE');
  const group = await loadGroup(tx, s, d.groupId);
  const eligible = group.grade_id
    ? Prisma.sql`select e.id from student_enrollments e join grade_levels g on g.id=e.grade_level_id and g.tenant_id=e.tenant_id where g.organization_id=${school}::uuid and g.is_active and e.tenant_id=${tenant}::uuid and e.student_id=${d.studentId}::uuid and e.deleted_at is null and e.status in (${Prisma.join([...ACTIVE_ENROLLMENT_STATUSES])}) and e.grade_level_id=${group.grade_id}::uuid and e.academic_year_id=${group.year_id}::uuid`
    : Prisma.sql`select e.id from student_program_enrollments e join programs p on p.id=e.program_id and p.tenant_id=e.tenant_id join academic_years y on y.tenant_id=e.tenant_id and y.id=${group.year_id}::uuid where p.organization_id=${school}::uuid and p.is_active and e.tenant_id=${tenant}::uuid and e.student_id=${d.studentId}::uuid and e.status='active' and e.program_id=${group.program_id}::uuid and extract(year from y.start_date) between e.admission_year and e.expected_completion_year`;
  check(
    (await tx.$queryRaw<object[]>`${eligible} limit 1`).length,
    'YEAR_OR_COHORT',
  );
  await validateCatalogue(tx, s, group);
  const active = await tx.student_subject_enrollments.findMany({
    where: {
      tenant_id: tenant,
      student_id: d.studentId,
      withdrawn_at: null,
      deleted_at: null,
      subject_code: {
        in: [...d.subjects, ...group.prerequisites.map((p) => p.other)],
      },
    },
    select: { subject_code: true },
    take: 201,
  });
  check(active.length <= 200, 'AMBIGUOUS_ENROLMENT');
  const codes = active.map((r) => r.subject_code);
  validateChoice(group, d.subjects, codes);
  check(!d.subjects.some((c) => codes.includes(c)), 'ALREADY_ENROLLED');
  const existing = await tx.$queryRaw<
    object[]
  >`select a.id from school_option_selections a join school_option_drafts g on (g.id,g.tenant_id,g.organization_id)=(a.draft_id,a.tenant_id,a.organization_id) where a.tenant_id=${tenant}::uuid and a.organization_id=${school}::uuid and a.student_id=${d.studentId}::uuid and a.withdrawn_at is null and a.id<>${d.id}::uuid and g.name=${group.name} and g.year_id=${group.year_id}::uuid and g.grade_id is not distinct from ${group.grade_id}::uuid and g.program_id is not distinct from ${group.program_id}::uuid limit 1`;
  if (existing.length) throw new ConflictException('WITHDRAW_BEFORE_RENEWAL');
}

export async function confirm(tx: Tx, s: Scope, d: SelectOption) {
  if (d.subjects.length) {
    const rows = await tx.student_subject_enrollments.createManyAndReturn({
      data: d.subjects.map((subject_code) => ({
        tenant_id: s.tenant,
        student_id: d.studentId,
        subject_code,
      })),
      skipDuplicates: true,
      select: { id: true, subject_code: true },
    });
    if (rows.length !== d.subjects.length)
      throw new ConflictException('ALREADY_ENROLLED');
    const links = Prisma.join(
      rows.map((r) => Prisma.sql`(${r.id}::uuid,${r.subject_code}::text)`),
    );
    const count =
      await tx.$executeRaw`update school_option_choices set enrollment_id=l.eid from (values ${links}) as l(eid,code) where ${s.where} and selection_id=${d.id}::uuid and subject_code=l.code and enrollment_id is null`;
    check(count === rows.length, 'ENROLMENT_MISMATCH');
  }
  await tx.$executeRaw`update school_option_selections set confirmed_by=${s.actor}::uuid,confirmed_at=now() where ${s.where} and id=${d.id}::uuid and confirmed_at is null and withdrawn_at is null`;
}
export async function withdraw(
  tx: Tx,
  s: Scope,
  id: string,
  student: string,
  confirmed: boolean,
) {
  const learner = await tx.students.findFirst({
    where: {
      tenant_id: s.tenant,
      organization_id: s.school,
      id: student,
      deleted_at: null,
    },
    select: { profile_id: true },
  });
  if (!learner || learner.profile_id === s.actor)
    throw new ForbiddenException();
  if (confirmed) {
    const links = await tx.$queryRaw<
      { enrollment_id: string }[]
    >`select enrollment_id from school_option_choices where ${s.where} and selection_id=${id}::uuid`;
    const ended = await tx.student_subject_enrollments.updateMany({
      where: {
        tenant_id: s.tenant,
        student_id: student,
        id: { in: links.map((r) => r.enrollment_id) },
        withdrawn_at: null,
        deleted_at: null,
        locked: false,
      },
      data: { withdrawn_at: new Date(), updated_at: new Date() },
    });
    check(ended.count === links.length, 'ENROLMENT_LOCKED_OR_CHANGED');
  }
  await tx.$executeRaw`update school_option_selections set withdrawn_by=${s.actor}::uuid,withdrawn_at=now() where ${s.where} and id=${id}::uuid and withdrawn_at is null`;
}
