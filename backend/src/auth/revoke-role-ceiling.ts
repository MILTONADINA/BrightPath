import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveRoleForMutationInOrganization } from './role-mutation-policy';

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
 * INV-TENANCY-002: the row is addressed by primary key, so `tenant_id` was the
 * ONLY predicate between a school-A admin and a school-B role row — and the
 * actor's own ceiling was resolved tenant-wide, which is structurally incapable
 * of noticing that the authorizing `admin` row belongs to a different school.
 * A school-A admin could therefore read a role-context id from
 * GET /auth/roles/contexts and DELETE school-B's teacher/HOD rows, locking that
 * school's staff out. Both sides are now resolved IN THE TARGET ROW'S SCHOOL:
 * only a role row effective in that school (its own, or a tenant-wide
 * `organization_id IS NULL` row) may revoke it, and a tenant-wide grant may be
 * revoked only by tenant-wide authority.
 *
 * Lives in its own file (mirroring invitation-role-ceiling) so the controller
 * stays under the backend controller god-file limit.
 */
export async function assertActorCanRevokeRoleContext(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  roleContextId: string,
): Promise<{ role: string; organizationId: string | null }> {
  // Prisma treats an `undefined` filter value as "no filter", so an empty id
  // would match an arbitrary row. Fail closed before touching the database.
  if (!tenantId || !actorUserId || !roleContextId) {
    throw new ForbiddenException('Cannot resolve the actor to revoke a role');
  }
  const target = await prisma.user_roles.findFirst({
    where: { id: roleContextId, tenant_id: tenantId },
    select: { role: true, organization_id: true },
  });
  if (!target) throw new NotFoundException('Role context not found');
  await resolveRoleForMutationInOrganization(
    prisma,
    tenantId,
    actorUserId,
    target.role,
    target.organization_id ?? null,
  );
  return {
    role: target.role,
    organizationId: target.organization_id ?? null,
  };
}
