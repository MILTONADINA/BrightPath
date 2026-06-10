import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

export interface StudentPerformanceChartPoint {
  name: string;
  average: number;
}

export interface EnrollmentChartPoint {
  month: string;
  enrollments: number;
}

/**
 * Chart-data aggregators for the portal Analytics dashboard charts
 * (apps/portal/src/components/analytics/StudentPerformanceChart.tsx and
 * EnrollmentChart.tsx). Both resolve the tenant from the caller's JWT via
 * the dashboard service's getTenantId helper (profiles.tenant_id) and never
 * trust a tenant supplied in the request.
 */
@Injectable()
export class AnalyticsChartsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dashboard: StatsDashboardService,
  ) {}

  /**
   * Per-subject average percentage, shaped for the bar chart
   * ({ name, average }). Optionally narrowed by class or subject.
   */
  async getStudentPerformanceChart(
    userId: string,
    filters?: { classId?: string; subjectId?: string },
  ): Promise<StudentPerformanceChartPoint[]> {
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
        subjects: { select: { name: true } },
      },
      take: 1000,
    });

    const bySubject = new Map<
      string,
      { name: string; sum: number; count: number }
    >();
    grades.forEach((g) => {
      if (!g.subject_id) return;
      const pct = Number(g.percentage ?? 0);
      const existing = bySubject.get(g.subject_id);
      if (existing) {
        existing.sum += pct;
        existing.count += 1;
      } else {
        bySubject.set(g.subject_id, {
          name: g.subjects?.name ?? 'Unknown',
          sum: pct,
          count: 1,
        });
      }
    });

    return Array.from(bySubject.values())
      .map((s) => ({
        name: s.name,
        average: s.count > 0 ? Math.round((s.sum / s.count) * 100) / 100 : 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Monthly enrollment counts for the trailing window, shaped for the area
   * chart ({ month, enrollments }). Buckets students by enrollment_date.
   */
  async getEnrollmentChart(
    userId: string,
    months = 12,
  ): Promise<EnrollmentChartPoint[]> {
    const tenantId = await this.dashboard.getTenantId(userId);
    if (!tenantId) return [];

    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - (months - 1));
    startDate.setDate(1);

    const students = await this.prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        enrollment_date: { gte: startDate },
      },
      select: { enrollment_date: true },
      take: 5000,
    });

    const buckets = new Map<string, number>();
    students.forEach((s) => {
      if (!s.enrollment_date) return;
      const month = s.enrollment_date.toISOString().slice(0, 7);
      buckets.set(month, (buckets.get(month) ?? 0) + 1);
    });

    return Array.from(buckets.entries())
      .map(([month, enrollments]) => ({ month, enrollments }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
}
