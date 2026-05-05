import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlatformStatsService {
  private readonly logger = new Logger(PlatformStatsService.name);

  constructor(private prisma: PrismaService) {}

  async getPlatformStats() {
    const [totalTenants, activeTenants, totalUsers] = await Promise.all([
      this.prisma.tenants.count(),
      this.prisma.tenants.count({ where: { status: 'active' } }),
      this.prisma.profiles.count(),
    ]);

    return {
      totalTenants,
      activeTenants,
      totalUsers,
      monthlyRevenue: 0,
    };
  }

  async getPlatformRevenue(startDate: string, endDate: string) {
    const result = await this.prisma.payments.aggregate({
      _sum: { amount: true },
      where: {
        status: 'completed',
        payment_date: {
          gte: new Date(startDate),
          lte: new Date(endDate),
        },
      },
    });
    return Number(result._sum.amount || 0);
  }

  async getPlatformMetrics() {
    const stats = await this.getPlatformStats();
    const revenue = await this.getPlatformRevenue(
      new Date(new Date().getFullYear(), 0, 1).toISOString(),
      new Date().toISOString(),
    );

    return {
      total_tenants: stats.totalTenants,
      active_tenants: stats.activeTenants,
      total_students: await this.prisma.students.count(),
      total_staff: await this.prisma.staff.count(),
      total_revenue: revenue,
      mrr: Math.round(revenue / 12),
      arr: revenue,
      churn_rate: 0,
      growth_rate: 0,
    };
  }

  async getPaymentIssues() {
    return this.prisma.payments
      .findMany({
        where: { status: 'failed' },
        select: {
          id: true,
          amount: true,
          created_at: true,
          tenant_id: true,
          tenants: { select: { name: true } },
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      })
      .then((payments) =>
        payments.map((p) => ({
          tenant_id: p.tenant_id,
          tenant_name: p.tenants?.name || 'Unknown',
          issue_type: 'failed',
          amount: Number(p.amount),
          due_date: p.created_at,
        })),
      );
  }

  async getQuotaBreaches() {
    try {
      const breaches = await this.prisma.$queryRaw<
        Array<{
          tenant_id: string;
          tenant_name: string;
          counter_key: string;
          current_value: number;
          limit_value: number;
        }>
      >`
        SELECT
          qc.tenant_id, t.name as tenant_name,
          qc.counter_key, qc.current_value,
          pe.limit_value
        FROM quota_counters qc
        JOIN tenants t ON qc.tenant_id = t.id
        JOIN tenant_subscription ts ON ts.tenant_id = qc.tenant_id
        JOIN plan_catalog pc ON ts.plan_id = pc.id
        JOIN plan_entitlements pe ON pe.plan_tier = pc.tier AND pe.feature_key = qc.counter_key
        WHERE qc.current_value > pe.limit_value AND pe.limit_value > 0
        ORDER BY qc.current_value DESC
        LIMIT 50
      `;
      return breaches;
    } catch (error) {
      this.logger.error(
        'getQuotaBreaches failed',
        (error as Error)?.message || error,
      );
      return [];
    }
  }
}
