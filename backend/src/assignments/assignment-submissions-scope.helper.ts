import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCanGradeAssignment,
  isPrivilegedGrader,
} from './assignment-grade-authz';

const NO_STUDENT = '00000000-0000-0000-0000-000000000000';

/**
 * Staff who may see draft (unpublished) assignments and every submission —
 * privileged graders (admin/school_admin/hod/principal) plus classroom
 * teachers. Allow-list so any future non-staff role fails closed.
 */
export function isAssignmentStaff(roles?: string[]): boolean {
  return (
    isPrivilegedGrader(roles) ||
    (roles ?? []).some((role) =>
      ['teacher', 'class_teacher', 'hod', 'hod_tvet'].includes(role),
    )
  );
}

/**
 * Object-level auth for an assignment's embedded submissions on GET
 * /assignments/:id. Privileged graders and teachers who own or teach the
 * assignment see every submission; a STUDENT
 * is scoped to their OWN submission row (resolved via students.profile_id) so a
 * peer's submission_text / score / feedback never leaks. Returns the Prisma
 * `include.assignment_submissions` value: `true` (all) or a scoped where-filter.
 */
export async function resolveSubmissionsInclude(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
  userId?: string,
  roles?: string[],
): Promise<Prisma.assignment_submissionsFindManyArgs | true> {
  if (userId && isAssignmentStaff(roles)) {
    const assignment = await prisma.lms_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
      select: { created_by: true, class_id: true, subject_id: true },
    });
    if (assignment) {
      await assertCanGradeAssignment(prisma, {
        tenantId,
        assignment,
        userId,
        roles,
      });
      return true;
    }
  }
  const student = userId
    ? await prisma.students.findFirst({
        where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      })
    : null;
  return { where: { student_id: student?.id ?? NO_STUDENT } };
}
