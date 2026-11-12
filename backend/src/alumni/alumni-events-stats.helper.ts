import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  alumniStudentScopeWhere,
  contributionAlumniScopeWhere,
  eventOrganizerScopeWhere,
} from './alumni-organization-scope.helper';

/**
 * Alumni dashboard aggregates for a tenant. Extracted from AlumniEventsService
 * to keep that file under the 200-line service cap.
 *
 * event_date is a @db.Date (calendar date at UTC midnight): "upcoming" must
 * compare against the START of the tenant-local day so an event dated TODAY is
 * still counted — comparing to `new Date()` (the current instant) drops it.
 */
export async function getAlumniStats(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
) {
  const startOfToday = await startOfTenantLocalDay(prisma, tenantId);
  const alumniWhere = {
    tenant_id: tenantId,
    ...alumniStudentScopeWhere(scope),
  };
  const [totalAlumni, activeAlumni, totalContributions, upcomingEvents] =
    await Promise.all([
      prisma.alumni.count({ where: alumniWhere }),
      prisma.alumni.count({
        // FR-002: the legacy is_contactable Boolean is not consent and not a
        // signal; "active" is the record status only.
        where: { ...alumniWhere, status: 'active' },
      }),
      prisma.alumni_contributions.groupBy({
        by: ['currency'],
        where: {
          tenant_id: tenantId,
          ...contributionAlumniScopeWhere(scope),
          // Same rule as getDonationStats (FR-006, US-44.3): only a
          // finance-proved, settled record raises a total; LEGACY_UNVERIFIED
          // and unreconciled claims are never summed.
          alumni_contribution_families: {
            is: { family: 'finance', state: 'RECEIVED_SETTLED' },
          },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.alumni_events.count({
        where: {
          tenant_id: tenantId,
          event_date: { gte: startOfToday },
          ...eventOrganizerScopeWhere(scope),
        },
      }),
    ]);

  const currentYear = new Date().getFullYear();
  const graduationYears = await prisma.alumni.groupBy({
    by: ['graduation_year'],
    where: {
      ...alumniWhere,
      graduation_year: { gte: currentYear - 10 },
    },
    _count: true,
  });

  const contributionAmountsByCurrency = totalContributions
    .filter((group) => group._count._all > 0)
    .map((group) => ({
      currency: group.currency?.trim().toUpperCase() || null,
      amount: new Prisma.Decimal(group._sum.amount ?? 0).toFixed(2),
      count: group._count._all,
    }))
    .sort((a, b) => (a.currency ?? '').localeCompare(b.currency ?? ''));
  const oneCurrency =
    contributionAmountsByCurrency.length === 1
      ? contributionAmountsByCurrency[0]
      : null;

  return {
    totalAlumni,
    activeAlumni,
    totalContributions: contributionAmountsByCurrency.reduce(
      (sum, group) => sum + group.count,
      0,
    ),
    // Compatibility scalar is safe only when exactly one denomination exists.
    totalContributionAmount:
      contributionAmountsByCurrency.length === 0
        ? '0.00'
        : (oneCurrency?.amount ?? null),
    contributionCurrency: oneCurrency?.currency ?? null,
    mixedCurrency: contributionAmountsByCurrency.length > 1,
    contributionAmountsByCurrency,
    upcomingEvents,
    graduationYearBreakdown: graduationYears,
  };
}
