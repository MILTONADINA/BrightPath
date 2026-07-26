import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_CURRENCY } from '../finance/currency-default';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Alumni statistics + donation (contribution) aggregates in the shapes the
 * portal consumes. Computed with count/groupBy (bounded), never row scans.
 * `mentors` / `publicProfiles` are not modelled on the alumni table, so they
 * are reported as 0 until those attributes are tracked.
 */
@Injectable()
export class AlumniStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStatistics(tenantId: string) {
    const currentYear = new Date().getFullYear();
    const [total, recentGraduates, byYear] = await Promise.all([
      this.prisma.alumni.count({ where: { tenant_id: tenantId } }),
      this.prisma.alumni.count({
        where: {
          tenant_id: tenantId,
          graduation_year: { gte: currentYear - 5 },
        },
      }),
      this.prisma.alumni.groupBy({
        by: ['graduation_year'],
        where: { tenant_id: tenantId },
        _count: { _all: true },
      }),
    ]);
    const byDecade: Record<string, number> = {};
    for (const g of byYear) {
      const decade = `${Math.floor(g.graduation_year / 10) * 10}`;
      byDecade[decade] = (byDecade[decade] ?? 0) + g._count._all;
    }
    return { total, recentGraduates, mentors: 0, publicProfiles: 0, byDecade };
  }

  async getDonationStats(tenantId: string, year?: number) {
    const where: Prisma.alumni_contributionsWhereInput = {
      tenant_id: tenantId,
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
    };
    let totalDonations = 0;
    let totalAmount = 0;
    // NOTE the difference from invoices: `alumni_contributions.currency` is
    // `String? @db.VarChar(3)` with NO database default, whereas
    // `invoices.currency` defaults to KES. A null here means "the officer did
    // not record one", so it is read as the school's default currency rather
    // than forming a currency of its own — but it is NOT evidence the gift was
    // in that currency, which is why a genuinely mixed set is flagged instead
    // of being quietly summed.
    const currencies = new Set<string>();
    for (const g of grouped) {
      totalDonations += g._count._all;
      totalAmount += g._sum.amount ? Number(g._sum.amount) : 0;
      if (g._count._all > 0) currencies.add(g.currency || DEFAULT_CURRENCY);
      const key = AlumniStatsService.typeKey(g.contribution_type);
      if (key) byType[key] += g._count._all;
    }
    return {
      totalDonations,
      totalAmount,
      // Sent WITH the amount so the portal formats it rather than guessing.
      currency:
        currencies.size === 0
          ? DEFAULT_CURRENCY
          : [...currencies].sort()[0],
      // totalAmount is a plain sum, so across two currencies it is not a real
      // amount of anything. Surfaced rather than silently presented.
      mixedCurrency: currencies.size > 1,
      byType,
    };
  }

  private static typeKey(type: string):
    | keyof {
        monetary: number;
        inKind: number;
        scholarship: number;
        infrastructure: number;
      }
    | null {
    const t = type.toLowerCase();
    if (t.includes('monetary') || t.includes('cash') || t.includes('money'))
      return 'monetary';
    if (t.includes('scholarship')) return 'scholarship';
    if (t.includes('infrastructure')) return 'infrastructure';
    if (t.includes('kind') || t.includes('in_kind')) return 'inKind';
    return null;
  }
}
