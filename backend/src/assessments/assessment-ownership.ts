import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Object-level authorization for assessment writes (edit/delete).
 *
 * The @Roles gate lets any TEACHER hit the endpoint; it does NOT bind a teacher
 * to the assessments they own. There is NO created_by column on assessments, so
 * ownership is derived from the teaching assignment: a plain teacher may only
 * mutate an assessment for a (class_section, subject) pair they are assigned to
 * (class_subjects.teacher_id === userId), mirroring the GradesOwnershipService
 * precedent. Privileged roles (admin/principal/HOD/exam_officer/…) bypass.
 */

const PRIVILEGED_ASSESSMENT_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
  'hod',
  'hod_tvet',
  'exam_officer',
];

export function isPrivilegedAssessmentRole(roles?: string[]): boolean {
  return (roles ?? []).some((r) => PRIVILEGED_ASSESSMENT_ROLES.includes(r));
}

function isPrivileged(roles?: string[]): boolean {
  return isPrivilegedAssessmentRole(roles);
}

/** Caller identity for object-level (teaching-assignment) authorization. */
export interface AssessmentCaller {
  userId: string;
  roles?: string[];
}

/**
 * Convenience wrapper: assert the (optional) caller may mutate the assessment.
 * No-op when `caller` is undefined (internal callers that already authorized).
 */
export function assertCallerCanMutateAssessment(
  prisma: PrismaService,
  assessment: { class_section_id: string | null; subject_id: string | null },
  tenantId: string,
  caller?: AssessmentCaller,
): Promise<void> {
  if (!caller) return Promise.resolve();
  return assertCanMutateAssessment(
    prisma,
    assessment,
    tenantId,
    caller.userId,
    caller.roles,
  );
}

/**
 * Throw unless the caller may mutate this assessment. Privileged roles bypass; a
 * plain teacher must be assigned to the assessment's class_section + subject.
 * The assessment row is already confirmed tenant-owned by the caller.
 */
export async function assertCanMutateAssessment(
  prisma: PrismaService,
  assessment: {
    class_section_id: string | null;
    subject_id: string | null;
  },
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  if (!userId || isPrivileged(roles)) return;
  // Without a class/subject we cannot evaluate the teaching assignment, so a
  // plain teacher is denied (fail closed) rather than silently allowed.
  if (!assessment.class_section_id || !assessment.subject_id) {
    throw new ForbiddenException(
      'You can only modify an assessment for a class/subject you teach',
    );
  }
  const assigned = await prisma.class_subjects.findFirst({
    where: {
      tenant_id: tenantId,
      class_section_id: assessment.class_section_id,
      subject_id: assessment.subject_id,
      teacher_id: userId,
    },
    select: { id: true },
  });
  if (!assigned) {
    throw new ForbiddenException(
      'You can only modify an assessment for a class/subject you teach',
    );
  }
}
