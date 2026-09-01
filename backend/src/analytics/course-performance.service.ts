import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';
import {
  computeCoursePerformance,
  CoursePerformanceAverageRow,
  CoursePerformancePoint,
} from './course-performance.util';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
  assertAnalyticsClassSectionAccess,
} from './analytics-access-scope.helper';

// Bounded most-recent window used ONLY for the trend arrow (not the average).
const TREND_WINDOW = 2000;

/**
 * Serves the portal Analytics dashboard "Course Performance" card
 * (apps/portal/src/components/analytics/CoursePerformanceCard.tsx). Resolves
 * the tenant from the caller's JWT via the dashboard service's getTenantId
 * helper (profiles.tenant_id) and never trusts a client-supplied tenant.
 */
@Injectable()
export class CoursePerformanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dashboard: StatsDashboardService,
  ) {}

  /**
   * Per-subject average percentage plus a data-derived trend, shaped for the
   * Course Performance card ({ name, average, trend }). The average is
   * aggregated over the FULL grade set DB-side; the trend is derived from a
   * period-over-period split of each subject's most-recent grades. Optionally
   * narrowed by class or subject.
   */
  async getCoursePerformance(
    userId: string,
    filters?: { classId?: string; subjectId?: string },
    context?: AnalyticsAccessContext,
  ): Promise<CoursePerformancePoint[]> {
    const tenantId =
      context?.tenantId ?? (await this.dashboard.getTenantId(userId));
    if (!tenantId) return [];
    if (context && filters?.classId) {
      await assertAnalyticsClassSectionAccess(
        this.prisma,
        context,
        filters.classId,
      );
    }

    const subjectFilter = filters?.subjectId
      ? Prisma.sql`AND g.subject_id = ${filters.subjectId}`
      : Prisma.empty;
    const classFilter = filters?.classId
      ? Prisma.sql`AND g.class_section_id = ${filters.classId}`
      : Prisma.empty;
    const organizationFilter = context
      ? analyticsOrganizationSql(
          context.organizationScope,
          'st.organization_id',
        )
      : Prisma.empty;

    // AVERAGE: aggregate the FULL grade set DB-side. An asc take:N page returns
    // only the OLDEST N grades, so a large tenant's per-subject average was a
    // stale, truncated sample that silently dropped rows. Null percentage -> 0
    // preserves the prior in-JS semantics.
    const averages = await this.prisma.$queryRaw<CoursePerformanceAverageRow[]>(
      Prisma.sql`
        SELECT g.subject_id AS subject_id,
               s.name AS name,
               AVG(COALESCE(g.percentage, 0)) AS average
        FROM grades g
        JOIN students st ON st.id = g.student_id AND st.tenant_id = g.tenant_id
        LEFT JOIN subjects s ON s.id = g.subject_id AND s.tenant_id = g.tenant_id
        WHERE g.tenant_id = ${tenantId}
          AND g.deleted_at IS NULL
          AND g.subject_id IS NOT NULL
          ${subjectFilter}
          ${classFilter}
          ${organizationFilter}
        GROUP BY g.subject_id, s.name
      `,
    );

    // TREND: a bounded sample is correct here — the arrow should reflect the
    // MOST-RECENT grades. DESC + take grabs the newest window (an asc cap would
    // freeze the arrow on the oldest rows); reversed to ascending so the
    // recent/older split stays chronological.
    const recent = await this.prisma.grades.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(filters?.subjectId ? { subject_id: filters.subjectId } : {}),
        ...(filters?.classId ? { class_section_id: filters.classId } : {}),
        ...(context && !context.organizationScope.tenantWide
          ? {
              students: {
                is: {
                  tenant_id: tenantId,
                  organization_id: {
                    in: context.organizationScope.organizationIds,
                  },
                },
              },
            }
          : {}),
      },
      select: { subject_id: true, percentage: true },
      orderBy: { created_at: 'desc' },
      take: TREND_WINDOW,
    });
    recent.reverse();

    return computeCoursePerformance(averages, recent);
  }
}
