import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { roleRowWriteScopeWhere } from './role-grant-scope.helper';
import {
  ROLE_CONTEXT_RESPONSE_SELECT,
  toRoleContextResponse,
} from './role-context-response.mapper';

/** Cross-user role reads are bounded by the schools granting caller authority. */
export async function listUserRolesInActorScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  targetUserId: string,
) {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    ['admin', 'principal', 'owner'],
  );
  const rows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: one target user's finite role universe;
    // truncating authorization state is the security bug.
    where: {
      user_id: targetUserId,
      tenant_id: tenantId,
      ...roleRowWriteScopeWhere(scope),
    },
    orderBy: { created_at: 'desc' },
    select: ROLE_CONTEXT_RESPONSE_SELECT,
  });
  return rows.map(toRoleContextResponse);
}
