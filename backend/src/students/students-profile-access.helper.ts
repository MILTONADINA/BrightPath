import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import { isLearnerOnly } from '../grades/grades-learner-visibility.helper';
import { studentReadRelationshipHolds } from '../common/guards/student-read-relationship';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { isLiveLearner } from '../common/guards/live-learner';
import { studentReadScopeWhere } from '../common/guards/school-scoped-resource.guards';

/**
 * Caller context used to enforce parent-child linkage on profile reads.
 * The by-profile endpoints are role-gated to ADMIN/TEACHER/PARENT, but the
 * param is profileId (not studentId) so the ParentChildGuard cannot run.
 * Instead the resolved student.id is validated post-fetch for PARENT callers.
 */
export interface CallerContext {
  userId: string;
  roles: string[];
  /** Schools of the rows that authorized the route (RolesGuard). */
  organizationScope?: ActorOrganizationScope;
  /** Rows that authorized the route; decide teacher vs school-wide authority. */
  authorizedRoleRows?: readonly ActorRoleRow[];
}

/**
 * INV-TENANCY-013: school predicate for a profile -> student lookup. Staff are
 * confined to their schools inside the query; learner-only callers are decided
 * by the guardian/self link below. No caller = internal call, no predicate.
 */
export function callerStudentScopeWhere(
  caller?: CallerContext,
): Prisma.studentsWhereInput {
  if (!caller) return {};
  return studentReadScopeWhere({
    authorizedRoles: caller.roles,
    organizationScope: caller.organizationScope,
  });
}

/**
 * For PARENT callers, verify the resolved student is one of their children.
 * Staff short-circuit inside validateParentChildAccess, but a teacher still
 * needs a teaching relationship with the student (INV-TENANCY-013).
 *
 * Returns false when the teacher is out of relationship. The by-profile routes
 * answer "no student record for this profile" with 200 null (clients rely on
 * it), so the caller maps false to that SAME null: a teacher cannot tell an
 * untaught student from a missing or sibling-school one. Skipped (true) when no
 * caller context is supplied (internal callers) or the student was not found.
 */
export async function enforceParentChildAccess(
  prisma: PrismaService,
  student: { id: string; organization_id: string } | null | undefined,
  tenantId: string,
  caller?: CallerContext,
): Promise<boolean> {
  if (!caller || !student) return true;
  if (isLearnerOnly(caller.roles)) {
    return learnerHoldsStudent(prisma, caller, student.id, tenantId);
  }
  return studentReadRelationshipHolds(
    prisma,
    {
      tenantId,
      userId: caller.userId,
      authorizedRoleRows: caller.authorizedRoleRows,
    },
    student,
  );
}

/**
 * INV-TENANCY-013: an unlinked child must answer exactly like a missing one.
 * The caller maps false to the same null, so the learner is never told the
 * record exists (no 403 naming the child).
 */
async function learnerHoldsStudent(
  prisma: PrismaService,
  caller: CallerContext,
  studentId: string,
  tenantId: string,
): Promise<boolean> {
  try {
    await validateParentChildAccess(
      prisma,
      caller.userId,
      studentId,
      caller.roles,
      tenantId,
    );
  } catch (error) {
    if (error instanceof ForbiddenException) return false;
    throw error;
  }
  // FR-103: a departed learner's own record answers like a missing one.
  const own = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, profile_id: caller.userId },
    select: { current_status: true, deleted_at: true },
  });
  return !own || isLiveLearner(own);
}
