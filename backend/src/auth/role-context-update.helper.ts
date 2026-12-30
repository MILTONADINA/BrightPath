import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateRoleContextDto } from './dto/role-context.dto';
import { resolveRoleReplacement } from './role-mutation-policy';
import {
  assertOwnerRemainsAfterRoleRemoval,
  isCanonicalOwnerRole,
} from './tenant-owner-continuity.guard';
import {
  ROLE_CONTEXT_RESPONSE_SELECT,
  toRoleContextResponseOrNull,
} from './role-context-response.mapper';
import {
  bumpPrincipalAuthority,
  principalOfRoleRow,
} from '../tenancy-lifecycle/authority-generation-bump.helper';

/**
 * Replace role-context metadata while enforcing both grant and revoke ceilings.
 *
 * The current role is included in updateMany's WHERE as a compare-and-set. This
 * prevents a concurrent privileged-role change between authorization and write
 * from being overwritten by an actor who was never allowed to revoke it.
 */
export async function updateRoleContextWithCeiling(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  id: string,
  data: UpdateRoleContextDto,
) {
  // Resolve the row and its organization even for a metadata-only PATCH.
  // Otherwise omitting `role` skipped the ceiling entirely and a school-A
  // admin could still rewrite the department/title on a school-B context.
  const replacement = await resolveRoleReplacement(
    prisma,
    tenantId,
    actorUserId,
    id,
    data.role,
  );
  return prisma.$transaction(async (tx) => {
    if (
      data.role !== undefined &&
      isCanonicalOwnerRole(replacement.currentRole) &&
      !isCanonicalOwnerRole(replacement.nextRole)
    ) {
      await assertOwnerRemainsAfterRoleRemoval(tx, tenantId, id);
    }
    const principalId = await principalOfRoleRow(tx, tenantId, id);
    const result = await tx.user_roles.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        role: replacement.currentRole,
        organization_id: replacement.organizationId,
      },
      data: {
        ...data,
        ...(data.role !== undefined ? { role: replacement.nextRole } : {}),
      },
    });
    if (result.count === 0) {
      throw new NotFoundException('Role context not found');
    }
    // FR-003: a role change may narrow authority; bump in the same tx.
    if (principalId && data.role !== undefined) {
      await bumpPrincipalAuthority(tx, {
        tenantId,
        principalId,
        reason: 'ROLE',
        actorUserId,
      });
    }
    const updated = await tx.user_roles.findFirst({
      where: { id, tenant_id: tenantId },
      select: ROLE_CONTEXT_RESPONSE_SELECT,
    });
    return toRoleContextResponseOrNull(updated);
  });
}
