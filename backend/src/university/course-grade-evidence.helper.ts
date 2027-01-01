/**
 * J072 (PROVISIONAL): the published final exam result of a course offering IS
 * the course grade. Publication and correction write the learner's next
 * achievement version in the same transaction, which prerequisites read. No
 * second way to enter a grade exists here.
 *
 * Which offering a result belongs to: the exam registration names the course
 * enrolment (`course_registration_id`) of that learner. A result that names no
 * enrolment, or one the learner has ended, grades no course.
 *
 * Passed: the institution's configured pass mark. No mark is ever assumed, so
 * without one the evidence records not passed.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export async function writeCourseGradeEvidence(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    publisherId: string;
    registrationId: string;
    markId: string;
  },
): Promise<void> {
  const { tenantId } = input;
  const exam = await tx.university_exam_registrations.findFirst({
    where: { id: input.registrationId, tenant_id: tenantId },
    select: { student_id: true, course_registration_id: true },
  });
  if (!exam?.student_id || !exam.course_registration_id) return;
  const enrolment = await tx.tertiary_course_enrolments.findFirst({
    where: {
      id: exam.course_registration_id,
      tenant_id: tenantId,
      student_id: exam.student_id,
    },
    select: { id: true, organization_id: true, offering_id: true },
  });
  if (!enrolment) return;
  const leaf = {
    tenant_id: tenantId,
    organization_id: enrolment.organization_id,
  };
  const ended = await tx.tertiary_course_enrolment_ends.findFirst({
    where: { ...leaf, enrolment_id: enrolment.id },
    select: { id: true },
  });
  if (ended) return;
  const own = await tx.students.findFirst({
    where: {
      id: exam.student_id,
      tenant_id: tenantId,
      profile_id: input.publisherId,
    },
    select: { id: true },
  });
  if (own) {
    throw new DomainException(
      ErrorCode.AUTH_ROLE_INSUFFICIENT,
      'Nobody publishes their own course grade',
    );
  }
  const offering = await tx.course_offerings.findFirst({
    where: { ...leaf, id: enrolment.offering_id },
    select: { courses: { select: { course_code: true } } },
  });
  const courseKey = offering?.courses?.course_code;
  if (!courseKey) return;
  const mark = await tx.university_exam_mark_entries.findFirst({
    where: { id: input.markId, tenant_id: tenantId },
    select: { mark: true },
  });
  if (!mark) return;
  const key = { ...leaf, student_id: exam.student_id, course_key: courseKey };
  const policy = await tx.university_exam_grading_policies.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { policy_version: 'desc' },
    select: { pass_mark: true },
  });
  const passMark = policy?.pass_mark ?? null;
  const latest = await tx.tertiary_achievement_evidence.findFirst({
    where: key,
    orderBy: { achievement_version: 'desc' },
    select: { achievement_version: true },
  });
  await tx.tertiary_achievement_evidence.create({
    data: {
      ...key,
      achievement_version: (latest?.achievement_version ?? 0) + 1,
      grade_state: 'published',
      enrolment_id: enrolment.id,
      mark: mark.mark,
      passed: passMark !== null && Number(mark.mark) >= Number(passMark),
    },
  });
}
