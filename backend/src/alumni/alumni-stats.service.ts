import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  alumniStudentScopeWhere,
  contributionAlumniScopeWhere,
} from './alumni-organization-scope.helper';

/**
 * Alumni statistics + donation (contribution) aggregates in the shapes the
 * portal consumes. Computed with count/groupBy (bounded), never row scans.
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

  async getDonationStats(
    tenantId: string,
    year: number | undefined,
    scope?: ActorOrganizationScope,
  ) {
    // Only a finance-proved, settled record counts (FR-006, US-44.3). Typed,
    // legacy LEGACY_UNVERIFIED and unreconciled claims raise no total.
    const where: Prisma.alumni_contributionsWhereInput = {
      tenant_id: tenantId,
      ...contributionAlumniScopeWhere(scope),
      alumni_contribution_families: {
        is: { family: 'finance', state: 'RECEIVED_SETTLED' },
      },
    };
    if (year) {
      // contribution_date, NOT created_at. `contribution_date` is
      // `DateTime @db.Date` — the calendar day the gift was MADE, and the
      // column the donations LIST on the same screen filters by (it is also
      // the indexed one). `created_at` is `@db.Timestamptz` — the instant an
      // officer keyed the row in. A gift made 2025-12-30 but entered
      // 2026-01-02 landed in the 2025 list and the 2026 stats, so the "Total
      // donations" card and the list beneath it disagreed on both years.
      where.contribution_date = {
        gte: new Date(`${year}-01-01T00:00:00Z`),
        lt: new Date(`${year + 1}-01-01T00:00:00Z`),
      };
    }
    // `currency` joins the group key. Without it these amounts were summed
    // blind across currencies: a 5,000 USD diaspora gift and a 100,000 KES
    // local gift returned totalAmount 105,000 — a number in no currency at all,
    // and the response carried no currency field for the portal to format with.
    // The write path allows any 3-char string (CreateContributionDto has
    // @IsOptional @MaxLength(3), no enum), so mixed currencies are reachable.
    const grouped = await this.prisma.alumni_contributions.groupBy({
      by: ['contribution_type', 'currency'],
      where,
      _count: { _all: true },
      _sum: { amount: true },
    });
    const byType = {
      monetary: 0,
      inKind: 0,
      scholarship: 0,
      infrastructure: 0,
      other: 0,
    };
    let totalDonations = 0;
    let summedAmount = new Prisma.Decimal(0);
    const knownCurrencies = new Set<string>();
    const amounts = new Map<
      string,
      { currency: string | null; amount: Prisma.Decimal }
    >();
    let unknownCurrency = false;
    for (const g of grouped) {
      totalDonations += g._count._all;
      const amount = new Prisma.Decimal(g._sum.amount ?? 0);
      summedAmount = summedAmount.plus(amount);
      const currency = g.currency?.trim().toUpperCase() || null;
      if (g._count._all > 0) {
        if (currency) knownCurrencies.add(currency);
        else unknownCurrency = true;
      }
      const bucketKey = currency ?? '__UNKNOWN__';
      const bucket = amounts.get(bucketKey) ?? {
        currency,
        amount: new Prisma.Decimal(0),
      };
      amounts.set(bucketKey, { ...bucket, amount: bucket.amount.plus(amount) });
      byType[AlumniStatsService.typeKey(g.contribution_type)] += g._count._all;
    }
    const amountsByCurrency = [...amounts.values()]
      .sort((a, b) => (a.currency ?? '').localeCompare(b.currency ?? ''))
      .map(({ currency, amount }) => ({
        currency,
        amount: amount.toFixed(2),
      }));
    const scalarIsSafe = knownCurrencies.size === 1 && !unknownCurrency;
    return {
      totalDonations,
      totalAmount:
        totalDonations === 0
          ? '0.00'
          : scalarIsSafe
            ? summedAmount.toFixed(2)
            : null,
      currency: scalarIsSafe ? [...knownCurrencies][0] : null,
      mixedCurrency: knownCurrencies.size > 1,
      unknownCurrency,
      amountsByCurrency,
      byType,
    };
  }

  private static typeKey(type: string): keyof {
    monetary: number;
    inKind: number;
    scholarship: number;
    infrastructure: number;
    other: number;
  } {
    const t = type.toLowerCase();
    if (
      t.includes('monetary') ||
      t.includes('financial') ||
      t.includes('cash') ||
      t.includes('money')
    )
      return 'monetary';
    if (t.includes('scholarship')) return 'scholarship';
    if (t.includes('infrastructure')) return 'infrastructure';
    if (t.includes('kind') || t.includes('in_kind')) return 'inKind';
    return 'other';
  }
}
