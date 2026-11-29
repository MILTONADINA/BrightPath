import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  resolveActorCapabilityOrganizationScope,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { studentReadScopeWhere } from '../common/guards/school-scoped-resource.guards';
import { studentReadRelationshipHolds } from '../common/guards/student-read-relationship';
import { requireActorId } from '../common/require-actor-id';
import { PrismaService } from '../prisma/prisma.service';
import { assertClassInOrganizationScope } from '../classes/class-organization-access.helper';

/**
 * The record half of the direct DELETE routes for students and classes,
 * applied inside SyncDeleteAuthzService so every sync path (intents, batch,
 * legacy record route, conflict resolution) gets it, not only the caller that
 * happened to resolve a school scope first. The scope comes from the actor's
 * OWN role rows that authorize the route's roles (as RolesGuard builds
 * `organizationScope`), never from the request; a missing, foreign-tenant or
 * sibling-school record answers the identical 404.
 */

/**
 * DELETE /students/:id: RolesGuard scope, then StudentSchoolScopeGuard (a
 * live student, `deleted_at: null`, in the caller's schools, with
 * school-wide authority over that school: studentReadScopeWhere and
 * studentReadRelationshipHolds), then StudentsCoreService.remove. What the
 * delete does is unchanged (softDeleteStudentCascade: active memberships
 * only; financial and academic history kept by design).
 */
export async function assertSyncStudentDeletable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  userId: string | undefined,
  routeRoles: readonly string[],
): Promise<void> {
  const actorId = requireActorId(userId);
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, actorId),
    routeRoles,
  );
  if (rows.length === 0) {
    throw new ForbiddenException(
      'No role row authorizes this organization-scoped operation',
    );
  }
  const student = await prisma.students.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...studentReadScopeWhere({ organizationScope: scopeFromRoleRows(rows) }),
    },
    select: { id: true, organization_id: true },
  });
  if (
    !student ||
    !(await studentReadRelationshipHolds(
      prisma,
      { tenantId, userId: actorId, authorizedRoleRows: rows },
      student,
    ))
  ) {
    throw new NotFoundException('Record not found');
  }
}

/**
 * DELETE /classes/:id: RolesGuard scope, then ClassesService.remove ->
 * removeScopedClass -> assertClassInOrganizationScope (tenant + the caller's
 * schools in the query: a sibling-school class is the same 404 as a missing
 * one). What the delete does is unchanged (softDeleteClassCascade).
 */
export async function assertSyncClassDeletable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  userId: string | undefined,
  routeRoles: readonly string[],
): Promise<void> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    requireActorId(userId),
    routeRoles,
  );
  await assertClassInOrganizationScope(prisma, id, tenantId, scope);
}
