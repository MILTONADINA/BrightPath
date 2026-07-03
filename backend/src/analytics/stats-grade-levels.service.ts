import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

export interface GradeLevelOverviewRow {
  gradeLevelId: string;
  name: string;
  level: number;
  students: number;
  classes: number;
  avgAttendance: number;
}

@Injectable()
export class StatsGradeLevelsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Per-grade-level overview for the headteacher dashboard: enrolled student
   * count, active class count, and 30-day attendance rate for every active
   * grade level in the caller's tenant. Tenant is derived from the JWT-resolved
   * userId — never the client. Returns [] when the tenant has no grade levels
   * so the UI renders an honest empty state instead of fabricated figures.
   */
  async getGradeLevelOverview(
    userId: string,
  ): Promise<GradeLevelOverviewRow[]> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) return [];

    const gradeLevels = await this.prisma.grade_levels.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, level: true },
      orderBy: { level: 'asc' },
      take: 100,
    });
    if (gradeLevels.length === 0) return [];

    const gradeIds = gradeLevels.map((g) => g.id);

    const [enrollGroups, classGroups, enrollments] = await Promise.all([
      this.prisma.student_enrollments.groupBy({
        by: ['grade_level_id'],
        where: {
          tenant_id: tenantId,
          grade_level_id: { in: gradeIds },
          status: { in: ENROLLED_STATUSES },
          deleted_at: null,
        },
        _count: { student_id: true },
      }),
      this.prisma.classes.groupBy({
        by: ['grade_level_id'],
        where: {
          tenant_id: tenantId,
          grade_level_id: { in: gradeIds },
          is_active: true,
        },
        _count: { _all: true },
      }),
      this.prisma.student_enrollments.findMany({
        where: {
          tenant_id: tenantId,
          grade_level_id: { in: gradeIds },
          status: { in: ENROLLED_STATUSES },
          deleted_at: null,
        },
        select: { student_id: true, grade_level_id: true },
        take: 5000,
      }),
    ]);

    const studentCountByGrade = new Map<string, number>();
    for (const g of enrollGroups) {
      studentCountByGrade.set(g.grade_level_id, g._count.student_id);
    }
    const classCountByGrade = new Map<string, number>();
    for (const c of classGroups) {
      classCountByGrade.set(c.grade_level_id, c._count._all);
    }

    const attendanceByGrade = await this.computeAttendanceByGrade(
      tenantId,
      enrollments,
    );

    return gradeLevels.map((gl) => ({
      gradeLevelId: gl.id,
      name: gl.name,
      level: gl.level,
      students: studentCountByGrade.get(gl.id) || 0,
      classes: classCountByGrade.get(gl.id) || 0,
      avgAttendance: attendanceByGrade.get(gl.id) ?? 0,
    }));
  }

  /**
   * Maps each enrolled student to a grade, then aggregates the last 30 days of
   * attendance entries (grouped in SQL by student+status) into a present/total
   * ratio per grade level. Returns a grade-id → rounded-percentage map.
   */
  private async computeAttendanceByGrade(
    tenantId: string,
    enrollments: Array<{ student_id: string; grade_level_id: string }>,
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (enrollments.length === 0) return result;

    const studentToGrade = new Map<string, string>();
    for (const e of enrollments)
      studentToGrade.set(e.student_id, e.grade_level_id);
    const studentIds = [...studentToGrade.keys()];

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const attGroups = await this.prisma.attendance_entries.groupBy({
      by: ['student_id', 'status'],
      where: {
        tenant_id: tenantId,
        student_id: { in: studentIds },
        created_at: { gte: thirtyDaysAgo },
      },
      _count: { _all: true },
    });

    const totals = new Map<string, { present: number; total: number }>();
    for (const row of attGroups) {
      const gradeId = studentToGrade.get(row.student_id);
      if (!gradeId) continue;
      const acc = totals.get(gradeId) || { present: 0, total: 0 };
      acc.total += row._count._all;
      if (row.status === 'present') acc.present += row._count._all;
      totals.set(gradeId, acc);
    }

    for (const [gradeId, acc] of totals) {
      result.set(
        gradeId,
        acc.total > 0 ? Math.round((acc.present / acc.total) * 100) : 0,
      );
    }
    return result;
  }
}
