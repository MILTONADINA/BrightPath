import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTenantTimezone,
  tenantDayStartUtc,
} from '../common/tenant-timezone.util';

export interface MaintenanceStats {
  pending: number;
  inProgress: number;
  completedThisMonth: number;
  urgent: number;
}

/**
 * Headline counters over the caller's tenant and schools (`scope` carries both
 * predicates).
 *
 * TENANT-LOCAL month boundary: a server-UTC month start would exclude
 * completions in the first hours of the tenant-local month for east-of-UTC
 * tenants. completed_at is a UTC instant, so resolve the UTC moment of the
 * tenant-local 1st-of-month (noon-UTC on the 1st is safely within the local
 * 1st for the platform's tz range).
 */
export async function computeMaintenanceStats(
  prisma: PrismaService,
  tenantId: string,
  scope: Prisma.maintenance_requestsWhereInput,
): Promise<MaintenanceStats> {
  const tz = await resolveTenantTimezone(prisma, tenantId);
  const localMonth = new Intl.DateTimeFormat('en-CA', { timeZone: tz })
    .format(new Date())
    .slice(0, 7); // YYYY-MM
  const monthStart = tenantDayStartUtc(
    tz,
    new Date(`${localMonth}-01T12:00:00Z`),
  );
  const [pending, inProgress, completedThisMonth, urgent] = await Promise.all([
    prisma.maintenance_requests.count({
      where: { ...scope, status: 'pending' },
    }),
    prisma.maintenance_requests.count({
      where: { ...scope, status: 'in_progress' },
    }),
    prisma.maintenance_requests.count({
      where: {
        ...scope,
        status: 'completed',
        completed_at: { gte: monthStart },
      },
    }),
    prisma.maintenance_requests.count({
      where: {
        ...scope,
        priority: 'urgent',
        status: { notIn: ['completed', 'cancelled'] },
      },
    }),
  ]);
  return { pending, inProgress, completedThisMonth, urgent };
}
