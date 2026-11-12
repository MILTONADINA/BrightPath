import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { endTenantAssuranceInTransaction } from '../security/factor-removal-revocation.helper';
import {
  assertOwnerRemainsAfterRoleRemoval,
  isCanonicalOwnerRole,
} from './tenant-owner-continuity.guard';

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
    const roleWhere = {
      id: roleContextId,
      tenant_id: tenantId,
      role: authorizedContext.role,
      organization_id: authorizedContext.organizationId,
    };
    const target = await tx.user_roles.findFirst({
      where: roleWhere,
      select: { user_id: true },
    });
    const result = await tx.user_roles.deleteMany({ where: roleWhere });
    if (result.count === 0) {
      throw new NotFoundException('Role context not found');
    }
    // Feature 42 FR-016: role removal ends the tenant-scope assurance.
    if (target?.user_id) {
      await endTenantAssuranceInTransaction(tx, { userId: target.user_id, tenantId });
    }
    return { success: true };
  });
}
