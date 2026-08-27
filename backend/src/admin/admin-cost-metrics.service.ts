import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMIN_COST_PRICING,
  databaseMegabytes,
  exactCostBreakdown,
  exactMonthlyCost,
  storageMegabytes,
  usageDisplayNumber,
} from './admin-cost-metrics.helper';

/** One usage line: measured current, month-end projection, and plan limit. */
export interface UsageMetric {
  current: number;
  estimated: number;
  limit: number | null;
}

/** Payload consumed by the portal CostMonitoringDashboard (CostMetricsData). */
export interface CostMetricsResult {
  apiRequests: UsageMetric;
  databaseSize: UsageMetric;
  storage: UsageMetric;
  realtimeConnections: UsageMetric;
  estimatedMonthlyCost: string;
  costBreakdown: {
    database: string;
    storage: string;
    api: string;
    realtime: string;
  };
}

/**
 * Per-tenant Supabase usage + estimated monthly cost.
 *
 * Honest derivation, never fabricated:
 *  - apiRequests   ← audit_logs rows this calendar month (our request ledger)
 *  - storage       ← SUM(documents.file_size) for live docs (bytes → MB)
 *  - databaseSize  ← row-count proxy across core transactional tables × avg
 *                    row bytes (there is no per-tenant Postgres byte metric
 *                    available to the app; this is a documented estimate)
 *  - realtime      ← 0 (Supabase-internal metric with no per-tenant app source)
 */
@Injectable()
export class AdminCostMetricsService {
  constructor(private readonly prisma: PrismaService) {}

  private empty(): CostMetricsResult {
    return {
      apiRequests: { current: 0, estimated: 0, limit: null },
      databaseSize: { current: 0, estimated: 0, limit: null },
      storage: { current: 0, estimated: 0, limit: null },
      realtimeConnections: { current: 0, estimated: 0, limit: null },
      estimatedMonthlyCost: '0.00',
      costBreakdown: {
        database: '0.00',
        storage: '0.00',
        api: '0.00',
        realtime: '0.00',
      },
    };
  }

  /** Cost + usage snapshot for the tenant pinned by authentication. */
  async costMetrics(tenantId?: string): Promise<CostMetricsResult> {
    if (!tenantId) return this.empty();

    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const dayOfMonth = now.getUTCDate();
    const daysInMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
    ).getUTCDate();
    const extrapolate = (v: number): number =>
      dayOfMonth > 0
        ? Math.round((v / dayOfMonth) * daysInMonth) // justified: dimensionless request-count projection, never money.
        : v;

    const [apiCount, storageAgg, grades, attendance, invoices, docs] =
      await Promise.all([
        this.prisma.audit_logs.count({
          where: { tenant_id: tenantId, created_at: { gte: monthStart } },
        }),
        this.prisma.documents.aggregate({
          where: { tenant_id: tenantId, deleted_at: null },
          _sum: { file_size: true },
        }),
        this.prisma.grades.count({
          where: { tenant_id: tenantId, deleted_at: null },
        }),
        this.prisma.attendance_entries.count({
          where: { tenant_id: tenantId },
        }),
        this.prisma.invoices.count({ where: { tenant_id: tenantId } }),
        this.prisma.documents.count({
          where: { tenant_id: tenantId, deleted_at: null },
        }),
      ]);

    const storageBytes = BigInt(storageAgg._sum.file_size ?? 0);
    const storageMb = storageMegabytes(storageBytes);

    const rowCount = grades + attendance + invoices + docs + apiCount;
    const dbMb = databaseMegabytes(rowCount);

    const apiRequests: UsageMetric = {
      current: apiCount,
      estimated: extrapolate(apiCount),
      limit: ADMIN_COST_PRICING.api.included,
    };
    const databaseSize: UsageMetric = {
      current: usageDisplayNumber(dbMb),
      estimated: usageDisplayNumber(dbMb),
      limit: ADMIN_COST_PRICING.database.included,
    };
    const storage: UsageMetric = {
      current: usageDisplayNumber(storageMb),
      estimated: usageDisplayNumber(storageMb),
      limit: ADMIN_COST_PRICING.storage.included,
    };
    const realtimeConnections: UsageMetric = {
      current: 0,
      estimated: 0,
      limit: ADMIN_COST_PRICING.realtime.included,
    };

    const costBreakdown = exactCostBreakdown({
      database: dbMb,
      storage: storageMb,
      api: new Prisma.Decimal(apiRequests.estimated),
      realtime: new Prisma.Decimal(realtimeConnections.estimated),
    });
    const estimatedMonthlyCost = exactMonthlyCost(costBreakdown);

    return {
      apiRequests,
      databaseSize,
      storage,
      realtimeConnections,
      estimatedMonthlyCost,
      costBreakdown,
    };
  }
}
