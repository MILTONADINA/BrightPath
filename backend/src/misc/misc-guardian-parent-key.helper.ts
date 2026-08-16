import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Resolve the guardian route ID to the profile UUID required by the FK. */
export async function resolveGuardianProfileId(
  prisma: PrismaService,
  tenantId: string,
  guardianId: string,
): Promise<string> {
  const guardian = await prisma.guardians.findFirst({
    where: { id: guardianId, tenant_id: tenantId },
    select: { id: true, user_id: true },
  });
  if (!guardian) throw new NotFoundException('Guardian not found');
  if (!guardian.user_id) {
    throw new BadRequestException('Guardian has no linked parent profile');
  }
  const profile = await prisma.profiles.findFirst({
    where: { id: guardian.user_id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!profile) {
    throw new BadRequestException('Guardian has no linked parent profile');
  }
  return profile.id;
}
