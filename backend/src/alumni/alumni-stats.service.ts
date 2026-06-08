import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
      where.created_at = {
        gte: new Date(`${year}-01-01T00:00:00Z`),
        lt: new Date(`${year + 1}-01-01T00:00:00Z`),
      };
    }
    const grouped = await this.prisma.alumni_contributions.groupBy({
      by: ['contribution_type'],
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
    for (const g of grouped) {
      totalDonations += g._count._all;
      totalAmount += g._sum.amount ? Number(g._sum.amount) : 0;
      const key = AlumniStatsService.typeKey(g.contribution_type);
      if (key) byType[key] += g._count._all;
    }
    return { totalDonations, totalAmount, byType };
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
