import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorCapabilityOrganizationScope,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';

/**
 * INV-TENANCY-002 school predicates for activities. Prisma bypasses RLS, so a
 * by-id or list read/write must carry the caller's school explicitly. Returns
 * {} only for a tenant-wide capability row; otherwise scopes to the schools the
 * caller holds one of `capabilityRoles` in. Fails closed (403) when none.
 */
export async function activityOrganizationWhere(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<Prisma.extra_curricular_activitiesWhereInput> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/** Session predicate: the session's parent activity lies in the caller's schools. */
export async function sessionOrganizationWhere(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<Prisma.activity_sessionsWhereInput> {
  const activity = await activityOrganizationWhere(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  return Object.keys(activity).length === 0
    ? {}
    : { extra_curricular_activities: activity };
}
