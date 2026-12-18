import { APP_ROLES } from '../../auth/app-roles';
import {
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../../common/organization-scope.helper';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Per-assessment ceiling guard for JSS practical scores. The DTO only bounds
 * @Min(0); the real cap is data-driven (assessment.max_score, the percentage
 * divisor) so a score must not exceed it (>100%). Mirrors grades-import
 * assertScoreWithinBounds / rubric-max. Throws 400 on overflow.
 */
export function assertJssScoreWithinBounds(
  score: number,
  maxScore: number,
): void {
  if (score > maxScore) {
    throw new BadRequestException(
      `Score ${score} must not exceed the assessment max of ${maxScore}`,
    );
  }
}

// Roles allowed to overwrite ANY teacher's JSS score. A plain teacher may only
// overwrite a score they entered themselves (mirrors GradesOwnershipService).
const PRIVILEGED_JSS_SCORE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
  'exam_officer',
];

/**
 * Object-level authz for OVERWRITING an existing JSS practical score: a plain
 * teacher may only overwrite a score THEY entered (graded_by). Privileged roles
 * bypass, and a brand-new score (no prior owner) is allowed. Mirrors
 * GradesOwnershipService.assertCanMutate — without it any teacher could overwrite
 * another teacher's recorded score for a student they don't teach.
 */
export function assertCanMutateJssScore(
  existingGradedBy: string | null,
  userId?: string,
  roles?: string[],
): void {
  const privileged = (roles ?? []).some((r) =>
    PRIVILEGED_JSS_SCORE_ROLES.includes(r),
  );
  if (
    userId &&
    !privileged &&
    existingGradedBy &&
    existingGradedBy !== userId
  ) {
    throw new ForbiddenException('You can only modify a score you entered');
  }
}

/**
 * Server-authoritative tenant enforcement for JSS practical-score writes.
 *
 * recordScore upserts on the GLOBAL unique key (assessment_id, student_id)
 * (schema.prisma @@unique) and Prisma bypasses RLS. The caller's tenant is
 * used only on the create branch, so without verifying both referenced ids
 * belong to the caller's tenant a tenant-A caller who knows a tenant-B
 * (assessment_id, student_id) pair could overwrite that score via the update
 * branch. This resolves the caller's tenant, then confirms both ids are
 * in-tenant (404 on miss) before the write, and returns the resolved tenant.
 */
/** POST jss/practical-scores admits ADMIN/TEACHER. */
const JSS_SCORE_WRITE_ROLES = [APP_ROLES.ADMIN, APP_ROLES.TEACHER] as const;

export async function resolveJssCallerTenant(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  // The caller's own identity row (userId is the authenticated subject and
  // profiles.id its auth identity key), so no tenant predicate can precede
  // it. Every JSS read and write resolves the caller's tenant here, once.
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
  return profile.tenant_id;
}

export async function resolveJssScoreTenant(
  prisma: PrismaService,
  userId: string,
  assessmentId: string,
  studentId: string,
  roles?: string[],
): Promise<{ tenantId: string; maxScore: number }> {
  const tenantId = await resolveJssCallerTenant(prisma, userId);
  // SEC-F8-SIB (ADR-006): the learner must be in a school of the caller's
  // route-authorizing staff row, not merely in the tenant.
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    JSS_SCORE_WRITE_ROLES,
  );

  const [assessment, student, existingScore] = await Promise.all([
    prisma.jss_practical_assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { id: true, max_score: true },
    }),
    prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
      select: { id: true },
    }),
    prisma.jss_practical_scores.findFirst({
      where: {
        assessment_id: assessmentId,
        student_id: studentId,
        tenant_id: tenantId,
      },
      select: { graded_by: true },
    }),
  ]);
  if (!assessment) throw new NotFoundException('Assessment not found');
  if (!student) throw new NotFoundException('Student not found');
  // Object-level authz: a plain teacher may only OVERWRITE a score they entered.
  assertCanMutateJssScore(existingScore?.graded_by ?? null, userId, roles);

  // max_score is the percentage divisor (Decimal(5,2), default 100). Surface it
  // so recordScore can reject a score above the assessment ceiling (>100%).
  return { tenantId, maxScore: Number(assessment.max_score ?? 100) };
}
