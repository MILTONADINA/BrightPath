import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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
    return { success: true };
  });
}
