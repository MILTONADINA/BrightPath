import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

export async function resolveOwnerAnalyticsScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId?: string,
): Promise<ActorOrganizationScope> {
  if (!actorUserId) return { tenantWide: true, organizationIds: [] };
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    ['owner', 'org_admin'],
  );
}

export function ownerOrganizationWhere(scope: ActorOrganizationScope) {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export function ownerOrganizationSql(scope: ActorOrganizationScope) {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND organization_id IN (${Prisma.join(scope.organizationIds)})`;
}
