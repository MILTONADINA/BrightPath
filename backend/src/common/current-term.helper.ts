/**
 * Feature 31 FR-003 (BM-156, PROVISIONAL): the one answer to "which term is
 * current". The term set current by hand, otherwise the term whose dates
 * contain the school's today, otherwise none; no reader falls back further. A
 * published term is never set current, so its school is served by date.
 */
import type { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from './tenant-timezone.util';

export async function findCurrentTerm(prisma: PrismaService, tenantId: string) {
  const setByHand = await prisma.terms.findFirst({
    where: { tenant_id: tenantId, is_current: true },
    orderBy: { start_date: 'desc' },
  });
  if (setByHand) return setByHand;
  const today = await startOfTenantLocalDay(prisma, tenantId);
  return prisma.terms.findFirst({
    where: {
      tenant_id: tenantId,
      start_date: { lte: today },
      end_date: { gte: today },
    },
    orderBy: { start_date: 'desc' },
  });
}
