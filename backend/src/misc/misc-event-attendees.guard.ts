import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export async function assertAttendeeUsersInTenant(
  prisma: PrismaService,
  tenantId: string,
  userIds: Array<string | undefined>,
): Promise<void> {
  const distinctIds = [...new Set(userIds.filter((id): id is string => !!id))];
  if (distinctIds.length === 0) return;

  const profiles = await prisma.profiles.findMany({
    // prisma-scan-allow-unbounded: the DTO bounds distinctIds to at most 100.
    where: { id: { in: distinctIds }, tenant_id: tenantId },
    select: { id: true },
  });
  const ownedIds = new Set(profiles.map((profile) => profile.id));
  if (distinctIds.some((id) => !ownedIds.has(id))) {
    throw new NotFoundException('Event attendee user not found');
  }
}
