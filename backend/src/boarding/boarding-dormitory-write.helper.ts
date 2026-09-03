import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertDormitoryWardensInTenant } from './boarding-dormitory-warden.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  boardingOrganizationScopeSql,
} from './boarding-organization-scope.helper';

/** Create only after the assigned staff rows are locked and revalidated. */
export function createDormitoryWithLockedWardens(
  prisma: PrismaService,
  data: Prisma.dormitoriesUncheckedCreateInput,
) {
  return prisma.$transaction(async (tx) => {
    await assertDormitoryWardensInTenant(tx, data.tenant_id, data, {
      lockStaffRows: true,
      organizationId: data.organization_id,
    });
    return tx.dormitories.create({ data });
  });
}

/** Lock replacement staff and the target dormitory before updating either. */
export function updateDormitoryWithLockedWardens(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.dormitoriesUncheckedUpdateInput,
  scope: ActorOrganizationScope,
  organizationId: string,
) {
  return prisma.$transaction(async (tx) => {
    // Staff offboarding follows the same staff-then-dormitory order, so a
    // concurrent termination cannot leave a tombstoned staff reference.
    await assertDormitoryWardensInTenant(tx, tenantId, data, {
      lockStaffRows: true,
      organizationId,
    });
    const organizationScope = boardingOrganizationScopeSql(
      Prisma.sql`d.organization_id`,
      scope,
    );
    const [locked] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT d.id
      FROM public.dormitories d
      WHERE d.id = ${id}::uuid
        AND d.tenant_id = ${tenantId}::uuid
        AND d.organization_id = ${organizationId}::uuid
        ${organizationScope}
      FOR UPDATE OF d
    `);
    if (!locked) throw new NotFoundException('Dormitory not found');
    const updated = await tx.dormitories.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        ...boardingRecordOrganizationWhere(scope),
      },
      data: { ...data, updated_at: new Date() },
    });
    if (updated.count !== 1) throw new NotFoundException('Dormitory not found');
    return tx.dormitories.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...boardingRecordOrganizationWhere(scope),
      },
    });
  });
}
