import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { ConvertedRevenue } from './platform-revenue-currency.helper';
import { SearchAuditLogsDto } from './dto/search-audit-logs.dto';
import {
  loadPreviousSubscriptionMrr,
  sumCatalogMrr,
} from './platform-mrr.helper';
import { searchAuditLogPage } from './platform-audit-pagination.helper';
import { exactDecimal, fixedMoney, pct } from './revenue-math.util';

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
    const [totalTenants, activeSubscriptions, revenue] = await Promise.all([
      this.prisma.tenants.count(),
      this.prisma.tenant_subscription.count({ where: { status: 'active' } }),
      this.getMonthToDateRevenue(),
    ]);
    const stats = await this.stats.getPlatformMetrics();
    return {
      totalTenants,
      activeSubscriptions,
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

  /**
   * GET /platform/audit-logs/search: control-plane facts only (FR-002,
   * BP-AUDIT-SEARCH-001). Payload fields are redacted: old/new values,
   * metadata, IP and user agent are always null and payload_redacted is true.
   */
  async searchAuditLogs(filters: SearchAuditLogsDto) {
    const page = await searchAuditLogPage(this.prisma, filters);
    return { ...page, data: page.data.map((row) => this.mapAuditRow(row)) };
  }

  private mapAuditRow(r: {
    id: string;
    tenant_id: string | null;
    user_id: string | null;
    action: string;
    resource_type: string;
    resource_id: string | null;
    created_at: Date;
  }) {
    // Feature 37 FR-001/FR-002: metadata only; the operator never receives a
    // payload, IP address or user agent (fields kept null for the contract).
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      user_id: r.user_id,
      action: r.action,
      entity_type: r.resource_type ?? null,
      entity_id: r.resource_id,
      old_values: null,
      new_values: null,
      metadata: null,
      ip_address: null,
      user_agent: null,
      payload_redacted: true as const,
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
    const currentMrr = sumCatalogMrr(subs);
    const previous = await loadPreviousSubscriptionMrr(this.prisma);
    const previousMrr = exactDecimal(previous.mrr);
    const growthRate = previousMrr.gt(0)
      ? pct(currentMrr.minus(previousMrr), previousMrr)
      : 0;
    return {
      current_mrr: fixedMoney(currentMrr),
      previous_mrr: fixedMoney(previousMrr),
      previous_mrr_currency: previous.currency,
      previous_mrr_unconverted_currencies: previous.unconvertedCurrencies,
      growth_rate: growthRate,
      projected_arr: fixedMoney(currentMrr.times(12)),
    };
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
