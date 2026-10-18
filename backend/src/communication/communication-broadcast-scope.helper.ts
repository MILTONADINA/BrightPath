import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import {
  organizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

/** The exact role capability guarding /communication/broadcasts. */
export const BROADCAST_ADMIN_CAPABILITY_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
] as const;

/** List only logs visible through the caller's broadcast-authorizing rows. */
export async function listActorBroadcasts(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
) {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    BROADCAST_ADMIN_CAPABILITY_ROLES,
  );
  return prisma.broadcast_logs.findMany({
    where: {
      tenant_id: tenantId,
      ...organizationRecordScopeWhere(scope),
    },
    orderBy: { created_at: 'desc' },
    take: 50,
  });
}
