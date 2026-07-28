import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateRoleContextDto } from './dto/role-context.dto';
import { resolveRoleReplacement } from './role-mutation-policy';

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
  const replacement =
    data.role === undefined
      ? null
      : await resolveRoleReplacement(
          prisma,
          tenantId,
          actorUserId,
          id,
          data.role,
        );
  const result = await prisma.user_roles.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      ...(replacement ? { role: replacement.currentRole } : {}),
    },
    data: {
      ...data,
      ...(replacement ? { role: replacement.nextRole } : {}),
    },
  });
  if (result.count === 0) {
    throw new NotFoundException('Role context not found');
  }
  return prisma.user_roles.findUnique({ where: { id } });
}
