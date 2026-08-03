import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export async function assertPresiderInTenant(
  prisma: PrismaService,
  tenantId: string,
  presiderId?: string | null,
): Promise<void> {
  if (!presiderId) return;

  const presider = await prisma.public_users.findFirst({
    where: { id: presiderId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!presider) throw new NotFoundException('Presider not found');
}
