import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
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
 * Staff roles (admin/teacher/principal) short-circuit inside
 * validateParentChildAccess, so this is a no-op for them. Skipped when no
 * caller context is supplied (internal callers) or the student was not found.
 */
export async function enforceParentChildAccess(
  prisma: PrismaService,
  studentId: string | undefined,
  tenantId: string,
  caller?: CallerContext,
): Promise<void> {
  if (!caller || !studentId) return;
  await validateParentChildAccess(
    prisma,
    caller.userId,
    studentId,
    caller.roles,
    tenantId,
  );
}
