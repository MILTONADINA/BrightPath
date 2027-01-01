import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import type { LmsModelAssignmentRow } from './lms-assignment-model-access.helper';

/**
 * The learner's current audience relationship to the assignment, as a version string bound
 * onto the attempt, or null when the learner is not in the audience. The school of the
 * learner must equal the school of a class anchor (ADR-006); the lookups carry the tenant.
 */
export async function resolveAudienceVersion(
  prisma: PrismaService,
  tenantId: string,
  student: { id: string; organization_id: string },
  assignment: LmsModelAssignmentRow,
): Promise<string | null> {
  if (assignment.anchor_kind === 'class_subject' && assignment.class_id) {
    if (student.organization_id !== assignment.organization_id) return null;
    const enrolment = await prisma.student_enrollments.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: student.id,
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
        class_sections: { class_id: assignment.class_id },
      },
      select: { id: true, updated_at: true },
    });
    return enrolment
      ? `enrol:${enrolment.id}:${enrolment.updated_at.toISOString()}`
      : null;
  }
  if (
    assignment.anchor_kind === 'course_offering' &&
    assignment.course_offering_id
  ) {
    const offering = await prisma.course_offerings.findFirst({
      where: { id: assignment.course_offering_id, tenant_id: tenantId },
      select: { course_id: true },
    });
    // An offering of a university course has no legacy enrolment to match.
    if (!offering?.course_id) return null;
    const enrolment = await prisma.student_course_enrollments.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: student.id,
        course_id: offering.course_id,
        status: { in: ENROLLED_STATUSES },
      },
      select: { id: true, updated_at: true },
    });
    return enrolment
      ? `course-enrol:${enrolment.id}:${enrolment.updated_at?.toISOString() ?? ''}`
      : null;
  }
  return null;
}
