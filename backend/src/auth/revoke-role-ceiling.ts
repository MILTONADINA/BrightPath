import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveRoleForMutation } from './role-mutation-policy';

/**
 * R30-04: revoking a role is ceiling-bound exactly like granting one.
 *
 * The R20-05 grant ceiling (assertInviterCanGrant) was wired only on the
 * additive side. The REVOKE direction — DELETE /auth/roles/contexts/:id — deleted
 * a user_roles row by id with NO check on the role it carried, so a tenant
 * ADMIN(35) could delete an OWNER(10)/platform_admin row and lock the incumbent
 * out without ever escalating their own role. The Prisma DB role bypasses RLS so
 * there is no DB-layer backstop.
 *
 * This helper resolves the target row's role (tenant-scoped) and requires the
 * actor to be able to GRANT that role before it may be removed — you may only
 * revoke a role no more privileged than your own. Fail closed: a row that does
 * not exist in the caller's tenant is NotFound; a missing actor/tenant is
 * rejected by assertInviterCanGrant.
 *
 * Lives in its own file (mirroring invitation-role-ceiling) so the controller
 * stays under the backend controller god-file limit.
 */
export async function assertActorCanRevokeRoleContext(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  roleContextId: string,
): Promise<string> {
  const target = await prisma.user_roles.findFirst({
    where: { id: roleContextId, tenant_id: tenantId },
    select: { role: true },
  });
  if (!target) throw new NotFoundException('Role context not found');
  await resolveRoleForMutation(prisma, tenantId, actorUserId, target.role);
  return target.role;
}
