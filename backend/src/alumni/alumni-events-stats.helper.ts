import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';

/**
 * Alumni dashboard aggregates for a tenant. Extracted from AlumniEventsService
 * to keep that file under the 200-line service cap.
 *
 * event_date is a @db.Date (calendar date at UTC midnight): "upcoming" must
 * compare against the START of the tenant-local day so an event dated TODAY is
 * still counted — comparing to `new Date()` (the current instant) drops it.
 */
export async function getAlumniStats(prisma: PrismaService, tenantId: string) {
  const startOfToday = await startOfTenantLocalDay(prisma, tenantId);
  const [totalAlumni, activeAlumni, totalContributions, upcomingEvents] =
    await Promise.all([
      prisma.alumni.count({ where: { tenant_id: tenantId } }),
      prisma.alumni.count({
        where: { tenant_id: tenantId, is_contactable: true },
      }),
      prisma.alumni_contributions.aggregate({
        where: { tenant_id: tenantId },
        _sum: { amount: true },
        _count: true,
      }),
      prisma.alumni_events.count({
        where: { tenant_id: tenantId, event_date: { gte: startOfToday } },
      }),
    ]);

  const currentYear = new Date().getFullYear();
  const graduationYears = await prisma.alumni.groupBy({
    by: ['graduation_year'],
    where: {
      tenant_id: tenantId,
      graduation_year: { gte: currentYear - 10 },
    },
    _count: true,
  });

  return {
    totalAlumni,
    activeAlumni,
    totalContributions: totalContributions._count,
    totalContributionAmount: totalContributions._sum.amount ?? 0,
    upcomingEvents,
    graduationYearBreakdown: graduationYears,
  };
}
