import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
  estimatedMonthlyCost: number;
  costBreakdown: {
    database: number;
    storage: number;
    api: number;
    realtime: number;
  };
}

/**
 * Supabase Pro-plan pricing mirror. Kept in lockstep with the portal's
 * PRICING.pro constant in CostMonitoringDashboard.tsx so the "coming soon"
 * flip surfaces identical numbers. Sizes are in MB; API is per-request.
 */
const PRICING = {
  base: 25,
  database: { included: 8 * 1024, overage: 0.125 },
  storage: { included: 100 * 1024, overage: 0.021 },
  api: { included: 500_000, overage: 0.0001 },
  realtime: { included: 200, overage: 0.1 },
};

const AVG_ROW_BYTES = 1024;
const BYTES_PER_MB = 1024 * 1024;

const round2 = (n: number): number => Math.round(n * 100) / 100;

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

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private empty(): CostMetricsResult {
    return {
      apiRequests: { current: 0, estimated: 0, limit: null },
      databaseSize: { current: 0, estimated: 0, limit: null },
      storage: { current: 0, estimated: 0, limit: null },
      realtimeConnections: { current: 0, estimated: 0, limit: null },
      estimatedMonthlyCost: 0,
      costBreakdown: { database: 0, storage: 0, api: 0, realtime: 0 },
    };
  }

  /** Cost + usage snapshot for the caller's tenant. */
  async costMetrics(userId: string): Promise<CostMetricsResult> {
    const tenantId = await this.tenant(userId);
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
      dayOfMonth > 0 ? Math.round((v / dayOfMonth) * daysInMonth) : v;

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

    const storageBytes = Number(storageAgg._sum.file_size ?? 0);
    const storageMb = round2(storageBytes / BYTES_PER_MB);

    const rowCount = grades + attendance + invoices + docs + apiCount;
    const dbMb = round2((rowCount * AVG_ROW_BYTES) / BYTES_PER_MB);

    const apiRequests: UsageMetric = {
      current: apiCount,
      estimated: extrapolate(apiCount),
      limit: PRICING.api.included,
    };
    const databaseSize: UsageMetric = {
      current: dbMb,
      estimated: dbMb,
      limit: PRICING.database.included,
    };
    const storage: UsageMetric = {
      current: storageMb,
      estimated: storageMb,
      limit: PRICING.storage.included,
    };
    const realtimeConnections: UsageMetric = {
      current: 0,
      estimated: 0,
      limit: PRICING.realtime.included,
    };

    const costBreakdown = {
      database: round2(
        Math.max(0, databaseSize.estimated - PRICING.database.included) *
          PRICING.database.overage,
      ),
      storage: round2(
        Math.max(0, storage.estimated - PRICING.storage.included) *
          PRICING.storage.overage,
      ),
      api: round2(
        Math.max(0, apiRequests.estimated - PRICING.api.included) *
          PRICING.api.overage,
      ),
      realtime: round2(
        Math.max(
          0,
          realtimeConnections.estimated - PRICING.realtime.included,
        ) * PRICING.realtime.overage,
      ),
    };

    const estimatedMonthlyCost = round2(
      PRICING.base +
        costBreakdown.database +
        costBreakdown.storage +
        costBreakdown.api +
        costBreakdown.realtime,
    );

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
