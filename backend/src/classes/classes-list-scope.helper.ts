import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CLASSES_READ_ROLES } from './classes-policy.roles';

/** Bind the class register to schools carried by rows authorizing this route. */
export async function classesListWhere(
  prisma: PrismaService,
  userId: string,
  grantedSchools?: string[],
): Promise<Prisma.classesWhereInput> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) throw new ForbiddenException('Tenant not found');
  const scope = grantedSchools
    ? { tenantWide: false, organizationIds: grantedSchools }
    : await resolveActorCapabilityOrganizationScope(
        prisma,
        user.tenant_id,
        userId,
        CLASSES_READ_ROLES,
      );
  return {
    tenant_id: user.tenant_id,
    is_active: true,
    ...(scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } }),
  };
}
