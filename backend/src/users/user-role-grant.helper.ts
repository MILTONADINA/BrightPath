import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertRoleTargetInTenant } from '../auth/role-mutation-policy';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import {
  assertActorCanMutateRoleInOrganization,
  resolveGrantOrganizationId,
} from '../auth/role-grant-scope.helper';
import { resolveUserRoleAdminRows } from './user-role-admin-authority.helper';
import { profileOrganizationAuthorityWhere } from './users-profile-organization-scope.helper';
import { withUserRoleMembershipTransaction } from './user-role-membership-transaction.helper';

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
    organizationId?: string;
  },
) {
  const {
    tenantId,
    targetUserId,
    requestedRole,
    actorUserId,
    organizationId: requestedOrganizationId,
  } = params;
  return withUserRoleMembershipTransaction(
    prisma,
    tenantId,
    targetUserId,
    async (tx) => {
      await assertRoleTargetInTenant(tx, tenantId, targetUserId);
      const actorRows = await resolveUserRoleAdminRows(
        tx,
        tenantId,
        actorUserId,
      );
      const actorScope = scopeFromRoleRows(actorRows);
      // INV-TENANCY-002: the target profile must sit inside the actor's school
      // scope, exactly as the PUT replacement path checks it
      // (user-role-set-replacement.helper.ts). A school-A admin granting to a
      // school-B user gets the same 404 as "no such user".
      const target = await tx.profiles.findFirst({
        where: {
          id: targetUserId,
          tenant_id: tenantId,
          ...profileOrganizationAuthorityWhere(actorScope),
        },
        select: { id: true },
      });
      if (!target) throw new NotFoundException('User not found in tenant');
      const organizationId = resolveGrantOrganizationId(
        actorScope,
        requestedOrganizationId,
      );
      const role = assertActorCanMutateRoleInOrganization(
        actorRows,
        organizationId,
        requestedRole,
      );
      const existing = await tx.user_roles.findFirst({
        where: {
          user_id: targetUserId,
          tenant_id: tenantId,
          organization_id: organizationId,
          role,
        },
        select: GRANT_SELECT,
      });
      if (existing) return existing;
      return tx.user_roles.create({
        data: {
          user_id: targetUserId,
          tenant_id: tenantId,
          organization_id: organizationId,
          role,
        },
        select: GRANT_SELECT,
      });
    },
  );
}
