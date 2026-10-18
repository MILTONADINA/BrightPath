import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assertCallerOwnsClass } from './teacher-class-ownership';
import type { TeacherCaller } from './teacher-caller';
import type { Prisma } from '@prisma/client';

/**
 * Read-only assessment queries for the teacher surface, extracted so
 * teacher-assessments.service.ts stays under the 200-line service cap.
 *
 * Every query keeps its tenant_id filter verbatim: Prisma runs as service_role
 * and BYPASSES RLS, so that filter is the only isolation on this path.
 */
export function findAssessmentDetail(
  prisma: PrismaService,
  assessmentId: string,
  authorizationWhere: Prisma.assessmentsWhereInput,
) {
  return prisma.assessments.findFirst({
    where: { id: assessmentId, AND: [authorizationWhere] },
    include: {
      classes: { select: { name: true } },
      subjects: { select: { name: true } },
    },
  });
}

export function findTermAssessments(
  prisma: PrismaService,
  authorizationWhere: Prisma.assessmentsWhereInput,
) {
  return prisma.assessments.findMany({
    where: authorizationWhere,
    select: { id: true, term_id: true, name: true, type: true },
    take: 100,
  });
}

/**
 * Counts a class's enrolled students. The ownership assertion runs FIRST and is
 * not optional: without it a plain teacher can count any class in the tenant,
 * which is an IDOR on roster size.
 */
export async function countClassStudents(
  prisma: PrismaService,
  classId: string,
  tenantId: string,
  caller?: TeacherCaller,
) {
  await assertCallerOwnsClass(prisma, classId, tenantId, caller);
  return prisma.student_enrollments.count({
    where: {
      deleted_at: null,
      class_section_id: classId,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
    },
  });
}
