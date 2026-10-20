import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

/**
 * INV-TENANCY-002: Prisma is service_role (RLS bypassed), so activity and
 * session rows are reachable only through the caller's school scope. Fails
 * closed (403) when no role row authorizes the capability.
 */
export function resolveActivitiesScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
}

/** School predicate for `extra_curricular_activities` (empty when tenant-wide). */
export function activityScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.extra_curricular_activitiesWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/** School predicate for `activity_sessions` via the owning activity. */
export function sessionScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.activity_sessionsWhereInput {
  return scope.tenantWide
    ? {}
    : { extra_curricular_activities: activityScopeWhere(scope) };
}

/** Session predicate for the caller's school scope (default: operator roles). */
export async function resolveSessionScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  roles: readonly string[] = ACTIVITIES_OPERATOR_ROLES,
): Promise<Prisma.activity_sessionsWhereInput> {
  return sessionScopeWhere(
    await resolveActivitiesScope(prisma, tenantId, actorUserId, roles),
  );
}

/** 404 unless the activity exists in the tenant AND the caller's school scope. */
export async function assertOperableActivity(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  activityId: string,
): Promise<void> {
  const scope = await resolveActivitiesScope(
    prisma,
    tenantId,
    actorUserId,
    ACTIVITIES_OPERATOR_ROLES,
  );
  const activity = await prisma.extra_curricular_activities.findFirst({
    where: {
      id: activityId,
      tenant_id: tenantId,
      ...activityScopeWhere(scope),
    },
    select: { id: true },
  });
  if (!activity) throw new NotFoundException('Activity not found');
}
