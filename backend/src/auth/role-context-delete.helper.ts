import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertOwnerRemainsAfterRoleRemoval,
  isCanonicalOwnerRole,
} from './tenant-owner-continuity.guard';
import {
  bumpPrincipalAuthority,
  principalOfRoleRow,
} from '../tenancy-lifecycle/authority-generation-bump.helper';

export async function deleteRoleContextWithContinuity(
  prisma: PrismaService,
  tenantId: string,
  roleContextId: string,
  authorizedContext: { role: string; organizationId: string | null },
): Promise<{ success: true }> {
  return prisma.$transaction(async (tx) => {
    if (isCanonicalOwnerRole(authorizedContext.role)) {
      await assertOwnerRemainsAfterRoleRemoval(tx, tenantId, roleContextId);
    }
    const principalId = await principalOfRoleRow(tx, tenantId, roleContextId);
    const result = await tx.user_roles.deleteMany({
      where: {
        id: roleContextId,
        tenant_id: tenantId,
        role: authorizedContext.role,
        organization_id: authorizedContext.organizationId,
      },
    });
    if (result.count === 0) {
      throw new NotFoundException('Role context not found');
    }
    // FR-003: the removed role must stop authorizing at the next request.
    if (principalId) {
      await bumpPrincipalAuthority(tx, { tenantId, principalId, reason: 'ROLE', actorUserId: null });
    }
    return { success: true };
  });
}
