import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';
import {
  computeCoursePerformance,
  CoursePerformancePoint,
} from './course-performance.util';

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
   * Course Performance card ({ name, average, trend }). The trend is computed
   * from a period-over-period split of each subject's grades (recent vs older
   * half by created_at) — never a hardcoded direction. Optionally narrowed by
   * class or subject.
   */
  async getCoursePerformance(
    userId: string,
    filters?: { classId?: string; subjectId?: string },
  ): Promise<CoursePerformancePoint[]> {
    const tenantId = await this.dashboard.getTenantId(userId);
    if (!tenantId) return [];

    const grades = await this.prisma.grades.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(filters?.subjectId ? { subject_id: filters.subjectId } : {}),
        ...(filters?.classId ? { class_section_id: filters.classId } : {}),
      },
      select: {
        subject_id: true,
        percentage: true,
        created_at: true,
        subjects: { select: { name: true } },
      },
      orderBy: { created_at: 'asc' },
      take: 2000,
    });

    return computeCoursePerformance(grades);
  }
}
