import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

export async function assertDepartmentChairInOrganization(
  prisma: Pick<PrismaService, 'staff'>,
  tenantId: string,
  organizationId: string,
  chairId?: string | null,
): Promise<void> {
  if (!chairId) return;
  const chair = await prisma.staff.findFirst({
    where: {
      user_id: chairId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
      employment_status: { in: ['active', 'probation', 'on_leave'] },
    },
    select: { id: true },
  });
  if (!chair) throw new NotFoundException(`Chair with ID ${chairId} not found`);
}
