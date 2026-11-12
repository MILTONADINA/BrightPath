import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { alumniStudentScopeWhere } from './alumni-organization-scope.helper';
import {
  donationStatsView,
  ledgerDonationTotals,
} from './alumni-donation-totals.helper';

/**
 * Alumni statistics + ledger-derived donation totals in the shapes the portal
 * consumes. Statistics use count/groupBy; donation totals are a bounded keyset
 * scan of finance records resolved through the finance ledger port.
 * These are administrative record counts ("Records"), not outcome claims.
 * `mentors` / `publicProfiles` are mentorship and directory measures: they are
 * collected only under an approved event inventory and feature-50 publication
 * grants (feature 45 FR-007), so they are reported as `null` and listed in
 * `notCollected` / `notMeasured` — never as an inferred 0 (US-45.5; feature 49
 * FR-002: a zero placeholder is never presented as a measurement).
 */
@Injectable()
export class AlumniStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStatistics(tenantId: string, scope?: ActorOrganizationScope) {
    const currentYear = new Date().getFullYear();
    const where = { tenant_id: tenantId, ...alumniStudentScopeWhere(scope) };
    const [total, recentGraduates, byYear] = await Promise.all([
      this.prisma.alumni.count({ where }),
      this.prisma.alumni.count({
        where: {
          ...where,
          graduation_year: { gte: currentYear - 5 },
        },
      }),
      this.prisma.alumni.groupBy({
        by: ['graduation_year'],
        where,
        _count: { _all: true },
      }),
    ]);
    const byDecade: Record<string, number> = {};
    for (const g of byYear) {
      const decade = `${Math.floor(g.graduation_year / 10) * 10}`;
      byDecade[decade] = (byDecade[decade] ?? 0) + g._count._all;
    }
    return {
      label: 'RECORDS' as const,
      total,
      recentGraduates,
      mentors: null,
      publicProfiles: null,
      notCollected: ['mentors', 'publicProfiles'],
      byDecade,
      notMeasured: ['mentors', 'publicProfiles'] as const,
    };
  }

  /**
   * GET /alumni/donations/stats (FR-006, US-44.3, SC-003). Totals come only
   * from the finance ledger through the settlement port, per currency; the
   * typed alumni_contributions amount is retired (FR-002) and never summed.
   */
  async getDonationStats(
    tenantId: string,
    year: number | undefined,
    scope?: ActorOrganizationScope,
  ) {
    const totals = await ledgerDonationTotals(this.prisma, {
      tenantId,
      scope,
      year,
    });
    return donationStatsView(totals);
  }
}
