import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Fail closed when a controller forgets to thread the route-authorizing scope. */
export function requireCounselingScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (!scope || (!scope.tenantWide && scope.organizationIds.length === 0)) {
    throw new ForbiddenException('Counseling school scope is required');
  }
  return scope;
}

function studentOrganizationWhere(scope: ActorOrganizationScope) {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/** Student relation predicate shared by every confidential session read. */
export function counselingSessionScopeWhere(
  tenantId: string,
  actorScope: ActorOrganizationScope | undefined,
): Prisma.counseling_sessionsWhereInput {
  const scope = requireCounselingScope(actorScope);
  return {
    tenant_id: tenantId,
    students: {
      tenant_id: tenantId,
      ...studentOrganizationWhere(scope),
    },
  };
}

/**
 * Validate a referenced student against the SAME school scope that authorized
 * the counseling route. Missing, foreign-tenant, deleted and cross-school ids
 * deliberately share one 404 response, so the guard is not an existence oracle.
 */
export async function assertCounselingStudentInScope(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  actorScope: ActorOrganizationScope | undefined,
): Promise<void> {
  const scope = requireCounselingScope(actorScope);
  const found = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      ...studentOrganizationWhere(scope),
    },
    select: { id: true },
  });
  if (!found) throw new NotFoundException(`Student ${studentId} not found`);
}
