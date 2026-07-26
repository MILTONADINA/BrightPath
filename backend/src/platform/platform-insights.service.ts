import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { ConvertedRevenue } from './platform-revenue-currency.helper';
import { SearchAuditLogsDto } from './dto/search-audit-logs.dto';

/**
 * Read-only platform analytics surface backing the portal platform-admin pages:
 * dashboard metrics, audit-log search, MRR, plus changelog / onboarding /
 * custom-report listings. Where no backing table exists (changelog,
 * onboarding-status, custom-reports) a well-formed empty list is returned so
 * the page renders without error rather than 404-ing.
 */
@Injectable()
export class PlatformInsightsService {
  private readonly logger = new Logger(PlatformInsightsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: PlatformStatsService,
    private readonly fx: PlatformRevenueFxService,
  ) {}

  /** GET /platform/dashboard/metrics — counts from tenants/profiles/students + MTD revenue. */
  async getDashboardMetrics() {
    const [totalTenants, revenue] = await Promise.all([
      this.prisma.tenants.count(),
      this.getMonthToDateRevenue(),
    ]);
    const stats = await this.stats.getPlatformMetrics();
    return {
      totalTenants,
      totalActiveUsers: Number(stats.total_staff ?? 0),
      totalStudentsManaged: Number(stats.total_students ?? 0),
      // Denominated in revenueCurrency. This used to be a bare sum of
      // payments.amount across tenants billing in DIFFERENT currencies, so a
      // Kenyan school's 500,000 KES plus a Nigerian school's 500,000 NGN was
      // reported as "1,000,000" and rendered by PlatformDashboard as
      // "KES 1,000,000" — a figure in no currency at all.
      revenueThisMonth: revenue.revenue,
      revenueCurrency: revenue.currency,
      revenueByCurrency: revenue.byCurrency,
      revenueMixedCurrency: revenue.mixedCurrency,
      revenueUnconvertedCurrencies: revenue.unconvertedCurrencies,
    };
  }

  private getMonthToDateRevenue(): Promise<ConvertedRevenue> {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return this.fx.paymentRevenue({
      status: 'completed',
      deleted_at: null,
      payment_date: { gte: start, lte: now },
    });
  }

  /** GET /platform/audit-logs/search — filtered query over the audit_logs table. */
  async searchAuditLogs(filters: SearchAuditLogsDto) {
    const where: Prisma.audit_logsWhereInput = {};
    if (filters.action) where.action = filters.action;
    if (filters.entity_type) where.resource_type = filters.entity_type;
    if (filters.tenant_id) where.tenant_id = filters.tenant_id;
    if (filters.user_id) where.user_id = filters.user_id;
    if (filters.dateFrom || filters.dateTo) {
      where.created_at = {};
      if (filters.dateFrom) where.created_at.gte = new Date(filters.dateFrom);
      if (filters.dateTo) {
        // created_at is Timestamptz: a date-only `dateTo` parses to UTC-midnight,
        // so `lte` would drop that final day's rows. Extend to end-of-day.
        const to = new Date(filters.dateTo);
        if (/^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo))
          to.setUTCHours(23, 59, 59, 999);
        where.created_at.lte = to;
      }
    }
    if (filters.search) {
      where.OR = [
        { action: { contains: filters.search, mode: 'insensitive' } },
        { resource_type: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    const rows = await this.prisma.audit_logs.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 200,
    });
    return rows.map((r) => this.mapAuditRow(r));
  }

  private mapAuditRow(r: {
    id: string;
    tenant_id: string | null;
    user_id: string | null;
    action: string;
    resource_type: string;
    resource_id: string | null;
    changes: Prisma.JsonValue;
    ip_address: string | null;
    user_agent: string | null;
    created_at: Date;
  }) {
    const changes = (r.changes ?? null) as Record<string, unknown> | null;
    return {
      id: r.id,
      tenant_id: r.tenant_id ?? '',
      user_id: r.user_id,
      action: r.action,
      entity_type: r.resource_type ?? null,
      entity_id: r.resource_id,
      old_values: (changes?.old as Record<string, unknown>) ?? null,
      new_values: (changes?.new as Record<string, unknown>) ?? null,
      metadata: changes,
      ip_address: r.ip_address,
      user_agent: r.user_agent,
      created_at:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at),
    };
  }

  /** GET /platform/revenue/mrr — MRR from active subscriptions' plan prices. */
  async getMrr() {
    const subs = await this.prisma.tenant_subscription.findMany({
      // prisma-scan-allow-unbounded: MRR must aggregate ALL active subscriptions platform-wide
      where: { status: 'active' },
      select: { plan_catalog: { select: { monthly_price_cents: true } } },
    });
    const currentMrr = subs.reduce(
      (sum, s) => sum + (s.plan_catalog?.monthly_price_cents ?? 0) / 100,
      0,
    );
    // previous_mrr comes from last month's COLLECTED payments, which are
    // per-tenant currencies — converted to one reporting currency here so the
    // growth-rate denominator is a real amount and not a cross-currency sum.
    const previous = await this.getPreviousMonthRevenue();
    const previousMrr = previous.revenue;
    const growthRate =
      previousMrr > 0 ? ((currentMrr - previousMrr) / previousMrr) * 100 : 0;
    return {
      current_mrr: Math.round(currentMrr * 100) / 100,
      previous_mrr: Math.round(previousMrr * 100) / 100,
      previous_mrr_currency: previous.currency,
      previous_mrr_unconverted_currencies: previous.unconvertedCurrencies,
      growth_rate: Math.round(growthRate * 100) / 100,
      projected_arr: Math.round(currentMrr * 12 * 100) / 100,
    };
  }

  private getPreviousMonthRevenue(): Promise<ConvertedRevenue> {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return this.fx.paymentRevenue({
      status: 'completed',
      deleted_at: null,
      payment_date: { gte: start, lte: end },
    });
  }

  /**
   * GET /platform/changelog — no changelog table exists; return [] so the
   * editor page renders an empty list rather than 404-ing.
   */
  getChangelog(): unknown[] {
    return [];
  }

  /**
   * GET /platform/onboarding-status — no tenant_onboarding table exists; return
   * [] so the onboarding overview renders empty rather than 404-ing.
   */
  getOnboardingStatus(): unknown[] {
    return [];
  }

  /**
   * GET /platform/custom-reports — no custom_reports table exists; return []
   * so the custom-reports page renders empty rather than 404-ing.
   */
  getCustomReports(): unknown[] {
    return [];
  }
}
