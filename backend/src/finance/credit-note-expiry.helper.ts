import type { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';

export async function creditNoteExpiryContext(
  prisma: PrismaService,
  tenantId: string,
): Promise<{ boundary: Date; where: Prisma.credit_notesWhereInput }> {
  const today = await resolveTenantLocalDate(prisma, tenantId);
  const boundary = new Date(`${today}T00:00:00.000Z`);
  return {
    boundary,
    where: {
      OR: [{ expires_at: null }, { expires_at: { gte: boundary } }],
    },
  };
}

export async function creditNoteExpiryEligibility(
  prisma: PrismaService,
  tenantId: string,
): Promise<Prisma.credit_notesWhereInput> {
  return (await creditNoteExpiryContext(prisma, tenantId)).where;
}
