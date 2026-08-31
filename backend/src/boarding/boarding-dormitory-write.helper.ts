import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertDormitoryWardensInTenant } from './boarding-dormitory-warden.helper';

/** Create only after the assigned staff rows are locked and revalidated. */
export function createDormitoryWithLockedWardens(
  prisma: PrismaService,
  data: Prisma.dormitoriesUncheckedCreateInput,
) {
  return prisma.$transaction(async (tx) => {
    await assertDormitoryWardensInTenant(tx, data.tenant_id, data, {
      lockStaffRows: true,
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
) {
  return prisma.$transaction(async (tx) => {
    // Staff offboarding follows the same staff-then-dormitory order, so a
    // concurrent termination cannot leave a tombstoned staff reference.
    await assertDormitoryWardensInTenant(tx, tenantId, data, {
      lockStaffRows: true,
    });
    const [locked] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id
      FROM public.dormitories
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `);
    if (!locked) throw new NotFoundException('Dormitory not found');
    return tx.dormitories.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  });
}
