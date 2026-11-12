import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  alumniStudentScopeWhere,
  eventOrganizerScopeWhere,
} from './alumni-organization-scope.helper';
import { ledgerDonationTotals } from './alumni-donation-totals.helper';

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
      // Same rule as getDonationStats (FR-006, US-44.3, SC-003): totals come
      // only from finance-ledger settlements, per currency, never typed amounts.
      ledgerDonationTotals(prisma, { tenantId, scope }),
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

  const contributionAmountsByCurrency = totalContributions.amountsByCurrency;
  const oneCurrency =
    contributionAmountsByCurrency.length === 1
      ? contributionAmountsByCurrency[0]
      : null;

  return {
    totalAlumni,
    activeAlumni,
    totalContributions: totalContributions.provedCount,
    // Compatibility scalar is safe only when exactly one denomination exists.
    totalContributionAmount: !totalContributions.complete
      ? null
      : contributionAmountsByCurrency.length === 0
        ? '0.00'
        : (oneCurrency?.amount ?? null),
    contributionCurrency: oneCurrency?.currency ?? null,
    mixedCurrency: contributionAmountsByCurrency.length > 1,
    contributionAmountsByCurrency,
    contributionUnprovedCount: totalContributions.unprovedCount,
    upcomingEvents,
    graduationYearBreakdown: graduationYears,
  };
}
