import { PrismaService } from '../prisma/prisma.service';
import {
  organizationRecordScopeWhere,
  resolveActorOrganizationScope,
} from '../common/organization-scope.helper';

/** Cross-user role reads are bounded by the schools granting caller authority. */
export async function listUserRolesInActorScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  targetUserId: string,
) {
  const scope = await resolveActorOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
  );
  return prisma.user_roles.findMany({
    where: {
      user_id: targetUserId,
      tenant_id: tenantId,
      ...organizationRecordScopeWhere(scope),
    },
    orderBy: { created_at: 'desc' },
    take: 100,
  });
}
