import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export async function resolveProfileTenantId(
  prisma: PrismaService,
  userId: string,
): Promise<string | null> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return profile?.tenant_id ?? null;
}

/** Resolve the authenticated profile to exactly one live tenant-scoped student row. */
export async function resolveCurrentStudentId(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  const tenantId = await resolveProfileTenantId(prisma, userId);
  if (!tenantId) throw new NotFoundException('Student profile not found');
  const students = await prisma.students.findMany({
    where: {
      tenant_id: tenantId,
      profile_id: userId,
      deleted_at: null,
    },
    select: { id: true },
    take: 2,
  });
  if (!students.length)
    throw new NotFoundException('Student profile not found');
  if (students.length !== 1) {
    throw new ConflictException('Current student profile is ambiguous');
  }
  return students[0].id;
}
