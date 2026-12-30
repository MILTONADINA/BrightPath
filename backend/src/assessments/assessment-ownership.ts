import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  hasHodDepartmentRole,
  isHodDeptBound,
  assertHodOwnsSubject,
} from '../grades/hod-department-guard';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { normalizeRole } from '../auth/app-roles';
import {
  assignmentMatchesTarget,
  loadEffectiveTeachingAssignments,
} from '../teacher/teacher-effective-assignment.helper';

/**
 * Object-level authorization for assessment writes (edit/delete).
 *
 * The @Roles gate lets any TEACHER hit the endpoint; it does NOT bind a teacher
 * to the assessments they own. There is NO created_by column on assessments, so
 * ownership is derived from the teaching assignment: assessments are stored at
 * the parent-class level (class_section_id FKs to classes.id), so a plain
 * teacher may mutate an assessment when assigned to any section of that
 * class+subject (class_subjects.teacher_id === userId, joined through
 * class_sections.class_id), mirroring the GradesOwnershipService precedent.
 * Privileged roles (admin/principal/HOD/exam_officer/…) bypass.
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
  'deputy_academics',
  'director_of_studies',
];

// KEEP hod/hod_tvet: this predicate gates who may REACH verified/released at all
// (the workflow then dept-binds them separately). Do NOT drop hod here.
export function isPrivilegedAssessmentRole(roles?: string[]): boolean {
  return (roles ?? []).some((r) => PRIVILEGED_ASSESSMENT_ROLES.includes(r));
}

// Tenant-wide EDIT/DELETE bypass = privileged roles EXCEPT hod/hod_tvet, which
// R76 dept-binds to their own department's subjects on the mutate path.
function isTenantWideAssessmentRole(roles?: string[]): boolean {
  return (roles ?? []).some(
    (r) =>
      PRIVILEGED_ASSESSMENT_ROLES.includes(r) &&
      r !== 'hod' &&
      r !== 'hod_tvet',
  );
}

/** Caller identity for object-level (teaching-assignment) authorization. */
export interface AssessmentCaller {
  userId: string;
  roles?: string[];
  /**
   * Set by the route when `userId` is an impersonated user: a grade review
   * edge then refuses rather than read that user's grants.
   */
  impersonated?: boolean;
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
): Promise<string[]> {
  if (!caller) return Promise.resolve([]);
  return resolveAssessmentMutationRoles(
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
async function resolveAssessmentMutationRoles(
  prisma: PrismaService,
  assessment: {
    class_section_id: string | null;
    subject_id: string | null;
  },
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<string[]> {
  if (!userId) {
    throw new ForbiddenException('Missing caller identity');
  }
  let organizationId: string | null = null;
  if (assessment.class_section_id) {
    const klass = await prisma.classes.findFirst({
      where: { id: assessment.class_section_id, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (!klass) {
      throw new ForbiddenException(
        'Assessment class is not in the caller tenant',
      );
    }
    organizationId = klass.organization_id;
  }
  const requested = new Set(
    (roles ?? [])
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
  const effectiveRoles = rolesEffectiveInOrganization(
    await resolveActorRoleRows(prisma, tenantId, userId),
    organizationId,
  )
    .map((role) => normalizeRole(role))
    .filter(
      (role): role is NonNullable<typeof role> =>
        role !== null && requested.has(role),
    );
  if (!effectiveRoles.length) {
    throw new ForbiddenException(
      'No role row authorizes this assessment in its school',
    );
  }
  if (isTenantWideAssessmentRole(effectiveRoles)) return effectiveRoles;
  // R76: a plain HOD editing/deleting an assessment is bound to their own
  // department's subjects (parity with the verify/release binding + grades).
  if (isHodDeptBound(effectiveRoles)) {
    await assertHodOwnsSubject(prisma, {
      userId,
      tenantId,
      subjectId: assessment.subject_id,
      roles: effectiveRoles,
    });
    return effectiveRoles;
  }
  // Without a class/subject we cannot evaluate the teaching assignment, so a
  // plain teacher is denied (fail closed) rather than silently allowed.
  if (!assessment.class_section_id || !assessment.subject_id) {
    throw new ForbiddenException(
      'You can only modify an assessment for a class/subject you teach',
    );
  }
  // assessments.class_section_id FKs to classes.id (the parent class), whereas
  // class_subjects.class_section_id FKs to class_sections.id. Resolve the
  // teaching assignment through the parent class: join class_subjects to its
  // class_sections relation and filter class_sections.class_id === the
  // assessment's parent class. A teacher assigned to ANY section of that
  // class+subject is authorized at the granularity assessments are stored.
  const assignments = await loadEffectiveTeachingAssignments(
    prisma,
    tenantId,
    userId,
    {
      tenantWide: false,
      organizationIds: organizationId ? [organizationId] : [],
    },
  );
  if (
    assignments.some((assignment) =>
      assignmentMatchesTarget(
        assignment,
        {
          classSectionId: null,
          parentClassId: assessment.class_section_id,
          organizationId,
        },
        assessment.subject_id ?? undefined,
      ),
    )
  ) {
    return effectiveRoles;
  }
  if (hasHodDepartmentRole(effectiveRoles)) {
    await assertHodOwnsSubject(prisma, {
      userId,
      tenantId,
      subjectId: assessment.subject_id,
      roles: effectiveRoles,
    });
    return effectiveRoles;
  }
  throw new ForbiddenException(
    'You can only modify an assessment for a class/subject you teach',
  );
}

/** Public assertion preserves the historical void contract for direct callers. */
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
  await resolveAssessmentMutationRoles(
    prisma,
    assessment,
    tenantId,
    userId,
    roles,
  );
}
