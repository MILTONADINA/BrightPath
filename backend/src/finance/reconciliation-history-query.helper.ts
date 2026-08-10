import { PrismaService } from '../prisma/prisma.service';

/** Fetch bounded, tenant-scoped reconciliation history for the service facade. */
export function fetchReconciliationHistory(
  prisma: Pick<PrismaService, 'payments'>,
  tenantId: string,
  limit: number,
) {
  if (!tenantId) return [];
  return prisma.payments.findMany({
    where: {
      tenant_id: tenantId,
      status: 'completed',
      deleted_at: null,
      invoices: { isNot: null },
    },
    take: Math.min(Math.max(Number(limit) || 10, 1), 100),
    orderBy: { updated_at: 'desc' },
    include: {
      invoices: true,
      students: { select: { first_name: true, last_name: true } },
    },
  });
}
