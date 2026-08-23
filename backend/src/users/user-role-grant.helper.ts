import { PrismaService } from '../prisma/prisma.service';
import { assertRoleTargetInTenant } from '../auth/role-mutation-policy';
import {
  resolveActorRoleRows,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  assertActorCanMutateRoleInOrganization,
  resolveGrantOrganizationId,
} from '../auth/role-grant-scope.helper';

const GRANT_SELECT = {
  id: true,
  role: true,
  tenant_id: true,
  organization_id: true,
} as const;

/**
 * Grant ONE role row on the authority the actor actually holds.
 *
 * INV-TENANCY-002: `user_roles` rows are school-scoped and
 * `organization_id IS NULL` is the ONLY tenant-wide grant. This write used to
 * omit `organization_id` entirely — every grant was minted tenant-wide — while
 * the ceiling that authorized it was read with `tenant_id` alone, so the school
 * the actor's own authority came from never entered the decision. A school-A
 * principal could therefore mint a tenant-wide `principal` row.
 *
 * The row is now filed under the school the actor's authority comes from, and
 * the ceiling is judged on the roles effective in THAT school. A tenant-wide
 * actor (every legacy role row, and every single-school tenant) is unaffected.
 *
 * Idempotent: the (user, tenant, organization, role) unique constraint means a
 * re-import returns the existing row instead of erroring.
 *
 * Lives outside UsersRolesAdminService so the service stays under the backend
 * god-file limit.
 */
export async function assignRoleInActorScope(
  prisma: PrismaService,
  params: {
    tenantId: string;
    targetUserId: string;
    requestedRole: string;
    actorUserId: string;
  },
) {
  const { tenantId, targetUserId, requestedRole, actorUserId } = params;
  await assertRoleTargetInTenant(prisma, tenantId, targetUserId);

  const actorRows = await resolveActorRoleRows(prisma, tenantId, actorUserId);
  const organizationId = resolveGrantOrganizationId(
    scopeFromRoleRows(actorRows),
  );
  // R20-05: the actor may not grant a role more privileged than their own —
  // judged on the roles that hold inside the school this grant lands in.
  const role = assertActorCanMutateRoleInOrganization(
    actorRows,
    organizationId,
    requestedRole,
  );

  const existing = await prisma.user_roles.findFirst({
    where: {
      user_id: targetUserId,
      tenant_id: tenantId,
      organization_id: organizationId,
      role,
    },
    select: GRANT_SELECT,
  });
  if (existing) return existing;

  return prisma.user_roles.create({
    data: {
      user_id: targetUserId,
      tenant_id: tenantId,
      organization_id: organizationId,
      role,
    },
    select: GRANT_SELECT,
  });
}
