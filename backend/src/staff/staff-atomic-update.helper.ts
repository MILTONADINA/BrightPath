import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { staffOrganizationScopeWhere } from './staff-organization-scope.helper';

/** Claim and update one still-live, tenant-and-organization-scoped staff row. */
export async function updateActiveStaffAtomically(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  organizationScope: ActorOrganizationScope,
  data: Prisma.staffUpdateManyMutationInput,
) {
  const [updated] = await prisma.staff.updateManyAndReturn({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...staffOrganizationScopeWhere(organizationScope),
    },
    data,
  });
  if (!updated) throw new BadRequestException('Staff member not found');
  return updated;
}
