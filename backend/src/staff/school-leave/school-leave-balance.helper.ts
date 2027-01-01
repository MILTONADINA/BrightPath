import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { toDateOnly } from '../work-leave/work-leave-access.helper';

/**
 * Days per year is one calendar year's entitlement: what is left is that figure
 * less the ledger of the requests of the same kind that start in the year.
 * Nothing is carried over (PROVISIONAL).
 */
export async function daysLeft(
  db: Prisma.TransactionClient | PrismaService,
  of: {
    tenantId: string;
    staffId: string;
    typeCode: string;
    year: string;
    daysPerYear: string;
    excludeRequestId?: string;
  },
): Promise<Prisma.Decimal> {
  const requests = await db.leave_requests.findMany({
    where: {
      tenant_id: of.tenantId,
      staff_id: of.staffId,
      leave_type_code: of.typeCode,
      start_date: {
        gte: toDateOnly(`${of.year}-01-01`),
        lte: toDateOnly(`${of.year}-12-31`),
      },
    },
    select: { id: true },
  });
  const used = await db.leave_balance_ledger.aggregate({
    where: {
      tenant_id: of.tenantId,
      staff_id: of.staffId,
      leave_request_id: {
        in: requests
          .map((r) => r.id)
          .filter((id) => id !== of.excludeRequestId),
      },
    },
    _sum: { days: true },
  });
  return new Prisma.Decimal(of.daysPerYear).plus(used._sum.days ?? 0);
}
