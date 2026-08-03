import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Validate an optional driver/staff link against its exact organization. */
export async function assertDriverStaffInOrganization(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  staffId?: string | null,
): Promise<void> {
  if (!staffId) return;
  const staff = await prisma.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!staff) throw new NotFoundException('Staff member not found');
}
