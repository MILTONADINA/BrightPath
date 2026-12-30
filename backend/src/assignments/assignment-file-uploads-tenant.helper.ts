import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface UploadedFileDto {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
}

export async function resolveUploadTenant(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  const u = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!u?.tenant_id) {
    throw new BadRequestException(
      'User not found or not associated with a tenant',
    );
  }
  return u.tenant_id;
}
