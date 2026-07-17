import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StatsMetricsService {
  private readonly logger = new Logger(StatsMetricsService.name);

  constructor(private prisma: PrismaService) {}
  async fetchSystemHealthMetrics() {
    try {
      const dbCheck = await this.prisma.$queryRaw<
        Array<{ ok: number }>
      >`SELECT 1 as ok`;
      const tables = await this.prisma.$queryRaw<
        Array<{ count: bigint }>
      >`SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'`;
      return {
        database: dbCheck?.length > 0 ? 'connected' : 'disconnected',
        tableCount: Number(tables?.[0]?.count || 0),
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(
        'fetchSystemHealthMetrics failed',
        error instanceof Error ? error.message : error,
      );
      return {
        database: 'disconnected',
        tableCount: 0,
        timestamp: new Date().toISOString(),
      };
    }
  }
  recordSystemHealthMetric() {
    return { success: true };
  }
  async fetchPerformanceMetrics() {
    try {
      const dbSize = await this.prisma.$queryRaw<
        Array<{ size: string }>
      >`SELECT pg_size_pretty(pg_database_size(current_database())) as size`;
      return {
        databaseSize: dbSize?.[0]?.size || 'unknown',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(
        'fetchPerformanceMetrics failed',
        error instanceof Error ? error.message : error,
      );
      return { databaseSize: 'unknown', timestamp: new Date().toISOString() };
    }
  }
  recordPerformanceMetric() {
    return { success: true };
  }
  async fetchLatestUsageSnapshot() {
    try {
      const [students, staff, invoices] = await Promise.all([
        this.prisma.students.count({
          where: { current_status: 'active', deleted_at: null },
        }),
        this.prisma.staff.count({ where: { deleted_at: null } }),
        this.prisma.invoices.count({ where: { deleted_at: null } }),
      ]);
      return { students, staff, invoices, timestamp: new Date().toISOString() };
    } catch (error) {
      this.logger.error(
        'fetchLatestUsageSnapshot failed',
        error instanceof Error ? error.message : error,
      );
      return null;
    }
  }
  async getNetworkAnalytics() {
    try {
      const [tenants, schools, totalStudents] = await Promise.all([
        this.prisma.tenants.count(),
        this.prisma.schools.count(),
        this.prisma.students.count({
          where: { current_status: 'active', deleted_at: null },
        }),
      ]);
      return { tenants, schools, totalStudents };
    } catch (error) {
      this.logger.error(
        'getNetworkAnalytics failed',
        error instanceof Error ? error.message : error,
      );
      return null;
    }
  }
  async fetchEngagementMetrics(tenantId: string) {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const [logins, assignments] = await Promise.all([
        this.prisma.audit_logs.count({
          where: {
            tenant_id: tenantId,
            action: { contains: 'login' },
            created_at: { gte: thirtyDaysAgo },
          },
        }),
        this.prisma.assignment_submissions.count({
          where: { tenant_id: tenantId, submitted_at: { gte: thirtyDaysAgo } },
        }),
      ]);
      return { logins, assignmentSubmissions: assignments, period: '30d' };
    } catch (error) {
      this.logger.error(
        'fetchEngagementMetrics failed',
        error instanceof Error ? error.message : error,
      );
      return [];
    }
  }
  async getStudentEnrollmentStats(tenantId: string) {
    try {
      // deleted_at: null excludes soft-deleted students.
      const countByStatus = (status: string) =>
        this.prisma.students.count({
          where: {
            tenant_id: tenantId,
            current_status: status,
            deleted_at: null,
          },
        });
      const [active, graduated, withdrawn, transferred] = await Promise.all([
        countByStatus('active'),
        countByStatus('graduated'),
        countByStatus('withdrawn'),
        countByStatus('transferred'),
      ]);
      return { active, graduated, withdrawn, transferred };
    } catch (error) {
      this.logger.error(
        'getStudentEnrollmentStats failed',
        error instanceof Error ? error.message : error,
      );
      return { active: 0, graduated: 0, withdrawn: 0, transferred: 0 };
    }
  }
  async getOnboardingFunnelData(tenantId: string) {
    try {
      // Aggregate DB-side over the FULL set (no 100-row cap) — a capped
      // findMany biased total_started + every rate. Mirrors getOnboardingStats.
      const [total, completed, durationRows, stepGroups] = await Promise.all([
        this.prisma.onboarding_state.count({ where: { tenant_id: tenantId } }),
        this.prisma.onboarding_state.count({
          where: { tenant_id: tenantId, completed_at: { not: null } },
        }),
        this.prisma.$queryRaw<Array<{ avg_seconds: string | null }>>`
          SELECT AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) AS avg_seconds
          FROM onboarding_state
          WHERE tenant_id = ${tenantId}
            AND completed_at IS NOT NULL AND started_at IS NOT NULL
        `,
        this.prisma.onboarding_state.groupBy({
          by: ['current_step'],
          where: { tenant_id: tenantId },
          _count: { _all: true },
        }),
      ]);
      // AVG() returns numeric (pg → string); coerce and default to 0.
      const avgCompletion = Number(durationRows?.[0]?.avg_seconds) || 0;
      // Merge null/0 current_step into one step-0 bucket (old `|| 0`).
      const stepCounts = new Map<number, number>();
      for (const g of stepGroups) {
        const step = g.current_step ?? 0;
        stepCounts.set(step, (stepCounts.get(step) || 0) + g._count._all);
      }
      return {
        total_started: total,
        overall_completion_rate: total ? (completed / total) * 100 : 0,
        avg_completion_time: avgCompletion,
        step_completion: [...stepCounts.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([step, count]) => ({
            step_name: `Step ${step}`,
            step_order: step,
            completed: count,
            abandoned: 0,
            avg_time_spent: 0,
            conversion_rate: total ? (count / total) * 100 : 0,
          })),
      };
    } catch (error) {
      this.logger.error(
        'getOnboardingFunnelData failed',
        error instanceof Error ? error.message : error,
      );
      return null;
    }
  }
  trackOnboardingEvent() {
    return { success: true };
  }
}
