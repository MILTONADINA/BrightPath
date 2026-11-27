import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { authoritativeAuditLogWhere } from '../audit/audit-read-scope.helper';
import { toIso } from './revenue-math.util';
import {
  PlatformRevenueSeriesService,
  type MonthlyRevenueData,
  type RevenueByCountryData,
  type RevenueByPlanData,
} from './platform-revenue-series.service';
import {
  PlatformRevenueBillingService,
  type OutstandingData,
  type TopTenantData,
} from './platform-revenue-billing.service';

/** A row in the platform dashboard tenant list. */
export interface DashboardTenant {
  id: string;
  name: string | null;
  type: string;
  subscription_plan: string | null;
  student_count: number;
  status: string;
  created_date: string;
}

/** A tenant flagged with a payment/subscription problem. */
export interface PaymentIssueTenant {
  tenant_id: string;
  status: string;
  current_period_end: string;
  tenants?: { name?: string | null } | null;
}

const PAYMENT_ISSUE_STATUSES = ['past_due', 'unpaid', 'canceled', 'cancelled'];

/**
 * Cross-tenant platform revenue/dashboard analytics backing the portal
 * platform-admin pages. Dashboard + audit-distinct queries live here; heavy
 * revenue aggregations are delegated to PlatformRevenueSeriesService to stay
 * within the per-file line limit. Empty inputs return well-formed empty shapes.
 */
@Injectable()
export class PlatformRevenueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly series: PlatformRevenueSeriesService,
    private readonly billing: PlatformRevenueBillingService,
  ) {}

  /** GET /platform/dashboard/tenants — tenant list with plan + student counts. */
  async getDashboardTenants(search?: string): Promise<DashboardTenant[]> {
    const where: Prisma.tenantsWhereInput = search
      ? { name: { contains: search, mode: 'insensitive' } }
      : {};
    const tenants = await this.prisma.tenants.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
      select: {
        id: true,
        name: true,
        type: true,
        status: true,
        created_at: true,
        tenant_subscription: {
          select: { plan_catalog: { select: { display_name: true } } },
        },
      },
    });

    const counts = await this.prisma.students.groupBy({
      by: ['tenant_id'],
      _count: { _all: true },
      where: { tenant_id: { in: tenants.map((t) => t.id) }, deleted_at: null },
    });
    const countByTenant = new Map(
      counts.map((c) => [c.tenant_id, c._count._all]),
    );

    return tenants.map((t) => ({
      id: t.id,
      name: t.name ?? null,
      type: t.type,
      subscription_plan:
        t.tenant_subscription?.plan_catalog?.display_name ?? null,
      student_count: countByTenant.get(t.id) ?? 0,
      status: String(t.status).toLowerCase(),
      created_date: toIso(t.created_at),
    }));
  }

  /** GET /platform/dashboard/payment-issues — tenants with billing problems. */
  async getPaymentIssues(): Promise<{
    count: number;
    tenants: PaymentIssueTenant[];
  }> {
    const subs = await this.prisma.tenant_subscription.findMany({
      // prisma-scan-allow-unbounded: platform-wide billing health check
      where: { status: { in: PAYMENT_ISSUE_STATUSES } },
      select: {
        tenant_id: true,
        status: true,
        current_period_end: true,
        tenants: { select: { name: true } },
      },
    });
    const tenants = subs.map((s) => ({
      tenant_id: s.tenant_id,
      status: s.status,
      current_period_end: s.current_period_end
        ? toIso(s.current_period_end)
        : '',
      tenants: s.tenants ? { name: s.tenants.name } : null,
    }));
    return { count: tenants.length, tenants };
  }

  /** GET /platform/audit-logs/actions — distinct action values for a filter. */
  async getAuditActions(): Promise<string[]> {
    const rows = await this.prisma.audit_logs.findMany({
      // FR-012/FR-013 (feature 78): bounded authoritative vocabulary, no counts.
      where: authoritativeAuditLogWhere(),
      distinct: ['action'],
      take: 100,
      select: { action: true },
      orderBy: { action: 'asc' },
    });
    return rows.map((r) => r.action).filter((a): a is string => Boolean(a));
  }

  /** GET /platform/audit-logs/entity-types — distinct resource_type values. */
  async getAuditEntityTypes(): Promise<string[]> {
    const rows = await this.prisma.audit_logs.findMany({
      where: authoritativeAuditLogWhere(),
      distinct: ['resource_type'],
      take: 100,
      select: { resource_type: true },
      orderBy: { resource_type: 'asc' },
    });
    return rows
      .map((r) => r.resource_type)
      .filter((a): a is string => Boolean(a));
  }

  /** GET /platform/revenue/monthly — delegated to the series service. */
  getMonthlyRevenue(): Promise<MonthlyRevenueData[]> {
    return this.series.getMonthlyRevenue();
  }

  /** GET /platform/revenue/by-plan — delegated to the series service. */
  getRevenueByPlan(): Promise<RevenueByPlanData[]> {
    return this.series.getRevenueByPlan();
  }

  /** GET /platform/revenue/by-country — delegated to the series service. */
  getRevenueByCountry(): Promise<RevenueByCountryData[]> {
    return this.series.getRevenueByCountry();
  }

  /** GET /platform/revenue/top-tenants — delegated to the billing service. */
  getTopTenants(): Promise<TopTenantData[]> {
    return this.billing.getTopTenants();
  }

  /** GET /platform/revenue/outstanding — delegated to the billing service. */
  getOutstanding(): Promise<OutstandingData[]> {
    return this.billing.getOutstanding();
  }
}
