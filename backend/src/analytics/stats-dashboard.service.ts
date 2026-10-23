import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UsageMetricsService } from './usage-metrics.service';
import { getScopedDashboardStats } from './analytics-dashboard-stats.helper';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
  analyticsOrganizationWhere,
} from './analytics-access-scope.helper';

@Injectable()
export class StatsDashboardService {
  private readonly logger = new Logger(StatsDashboardService.name);

  constructor(
    private prisma: PrismaService,
    private readonly usageMetrics: UsageMetricsService,
  ) {}

  /** Tenant for a tenant-predicated query; an unresolved tenant fails closed. */
  async getTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  async getDashboardStats(
    userId: string,
    roles: string[] = [],
    context?: AnalyticsAccessContext,
  ) {
    return getScopedDashboardStats(this.prisma, userId, roles, context);
  }

  async getAcademicPerformance(
    userId: string,
    termId?: string,
    context?: AnalyticsAccessContext,
  ) {
    const tenantId = context?.tenantId ?? (await this.getTenantId(userId));
    // Aggregate the FULL grade set DB-side — a take:100 unordered page is a
    // random slice that drops subjects/biases averages; studentCount is DISTINCT
    // students (not grade rows). Null percentage -> 0 (prior semantics).
    const termFilter = termId
      ? Prisma.sql`AND g.term_id = ${termId}`
      : Prisma.empty;
    const organizationFilter = context
      ? analyticsOrganizationSql(
          context.organizationScope,
          'st.organization_id',
        )
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<
      Array<{
        subject_id: string;
        subject_name: string;
        average_score: number;
        pass_rate: number;
        student_count: number;
      }>
    >(Prisma.sql`
      SELECT g.subject_id AS subject_id,
             COALESCE(s.name, 'Unknown') AS subject_name,
             ROUND(AVG(COALESCE(g.percentage, 0)))::int AS average_score,
             ROUND(100.0 * COUNT(*) FILTER (WHERE COALESCE(g.percentage, 0) >= 50) / NULLIF(COUNT(*), 0))::int AS pass_rate,
             COUNT(DISTINCT g.student_id)::int AS student_count
      FROM grades g
      JOIN students st ON st.id = g.student_id AND st.tenant_id = g.tenant_id
      LEFT JOIN subjects s ON s.id = g.subject_id AND s.tenant_id = g.tenant_id
      WHERE g.tenant_id = ${tenantId} AND g.deleted_at IS NULL AND g.subject_id IS NOT NULL
        ${termFilter}
        ${organizationFilter}
      GROUP BY g.subject_id, s.name
    `);
    return rows.map((r) => ({
      subjectId: r.subject_id,
      subjectName: r.subject_name,
      averageScore: Number(r.average_score) || 0,
      passRate: Number(r.pass_rate) || 0,
      studentCount: Number(r.student_count) || 0,
    }));
  }

  async getOnboardingStats(userId: string, context?: AnalyticsAccessContext) {
    const tenantId = context?.tenantId ?? (await this.getTenantId(userId));
    // A school-scoped actor sees only users whose profile is in their schools.
    const scope = context
      ? {
          users: {
            profiles: analyticsOrganizationWhere(context.organizationScope),
          },
        }
      : {};
    const stats = await this.prisma.onboarding_state.aggregate({
      where: { tenant_id: tenantId, ...scope },
      _count: { id: true },
    });
    const completed = await this.prisma.onboarding_state.count({
      where: { tenant_id: tenantId, current_step: { gt: 10 }, ...scope },
    });
    return {
      totalProfiles: stats._count.id,
      completedProfiles: completed,
      pendingVerification: 0,
      completionRate:
        stats._count.id > 0
          ? Math.round((completed / stats._count.id) * 100)
          : 0,
    };
  }

  async getRecentSignups(
    userId: string,
    days = 30,
    context?: AnalyticsAccessContext,
  ) {
    const tenantId = context?.tenantId ?? (await this.getTenantId(userId));
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    return this.prisma.profiles.findMany({
      where: {
        tenant_id: tenantId,
        created_at: { gte: startDate },
        ...(context
          ? analyticsOrganizationWhere(context.organizationScope)
          : {}),
      },
      orderBy: { created_at: 'desc' },
      select: { created_at: true, status: true },
      take: 100,
    });
  }

  async fetchValidationRules(userId: string) {
    const tenantId = await this.getTenantId(userId);
    const setting = await this.prisma.system_settings.findFirst({
      where: { tenant_id: tenantId, key: 'validation_rules' },
    });
    return setting?.value || {};
  }

  async calculateRealTimeUsage(userId: string) {
    const tenantId = await this.getTenantId(userId);
    return this.usageMetrics.calculateRealTimeUsage(tenantId);
  }
}
