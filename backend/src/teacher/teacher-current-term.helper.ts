import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';

/** Tenant-local current-term lookup shared by the teacher facade. */
export async function findTeacherCurrentTerm(
  prisma: PrismaService,
  tenantId: string,
) {
  const startOfToday = await startOfTenantLocalDay(prisma, tenantId);
  return prisma.terms.findFirst({
    where: {
      tenant_id: tenantId,
      start_date: { lte: startOfToday },
      end_date: { gte: startOfToday },
    },
    orderBy: { start_date: 'desc' },
  });
}
