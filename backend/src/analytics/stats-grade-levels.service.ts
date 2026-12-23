import {
  effectiveMarkSql,
  REGISTER_CORRECTIONS,
} from '../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
  analyticsOrganizationWhere,
} from './analytics-access-scope.helper';
import {
  gradeAttendanceCovered,
  gradeAttendanceScope,
} from './stats-grade-levels-attendance.helper';

export interface GradeLevelOverviewRow {
  gradeLevelId: string;
  name: string;
  level: number;
  students: number;
  classes: number;
  /** Null when the caller holds no school-leadership role for this grade's school. INV-TENANCY-020. */
  avgAttendance: number | null;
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
    context?: AnalyticsAccessContext,
  ): Promise<GradeLevelOverviewRow[]> {
    const profile = context
      ? null
      : await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        });
    const tenantId = context?.tenantId ?? profile?.tenant_id;
    if (!tenantId) return [];

    const gradeLevels = await this.prisma.grade_levels.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...(context
          ? analyticsOrganizationWhere(context.organizationScope, true)
          : {}),
      },
      select: { id: true, name: true, level: true, organization_id: true },
      orderBy: { level: 'asc' },
      take: 100,
    });
    if (gradeLevels.length === 0) return [];

    const gradeIds = gradeLevels.map((g) => g.id);
    // INV-TENANCY-020: only grades whose school a leadership row covers are
    // aggregated; every other grade is returned with avgAttendance null.
    const attendanceScope = gradeAttendanceScope(context);
    const attendedGradeIds = gradeLevels
      .filter((g) => gradeAttendanceCovered(attendanceScope, g.organization_id))
      .map((g) => g.id);

    const [enrollGroups, classGroups, attendanceByGrade] = await Promise.all([
      this.prisma.student_enrollments.groupBy({
        by: ['grade_level_id'],
        where: {
          tenant_id: tenantId,
          grade_level_id: { in: gradeIds },
          status: { in: ENROLLED_STATUSES },
          deleted_at: null,
          ...(context
            ? {
                students: analyticsOrganizationWhere(context.organizationScope),
              }
            : {}),
        },
        _count: { student_id: true },
      }),
      this.prisma.classes.groupBy({
        by: ['grade_level_id'],
        where: {
          tenant_id: tenantId,
          grade_level_id: { in: gradeIds },
          is_active: true,
          ...(context
            ? analyticsOrganizationWhere(context.organizationScope)
            : {}),
        },
        _count: { _all: true },
      }),
      this.computeAttendanceByGrade(
        tenantId,
        attendedGradeIds,
        attendanceScope,
      ),
    ]);

    const studentCountByGrade = new Map<string, number>();
    for (const g of enrollGroups) {
      studentCountByGrade.set(g.grade_level_id, g._count.student_id);
    }
    const classCountByGrade = new Map<string, number>();
    for (const c of classGroups) {
      classCountByGrade.set(c.grade_level_id, c._count._all);
    }

    return gradeLevels.map((gl) => ({
      gradeLevelId: gl.id,
      name: gl.name,
      level: gl.level,
      students: studentCountByGrade.get(gl.id) || 0,
      classes: classCountByGrade.get(gl.id) || 0,
      avgAttendance: gradeAttendanceCovered(attendanceScope, gl.organization_id)
        ? (attendanceByGrade.get(gl.id) ?? null)
        : null,
    }));
  }

  /**
   * Aggregates the last 30 days of attendance into a present/total ratio per
   * grade level over the FULL enrolled population, DB-side. The prior code
   * paged student_enrollments with an unordered `take: 5000`, so any tenant
   * with >5000 enrolled students computed the rate over an arbitrary subset and
   * a grade whose students all fell past the cap reported 0% despite real data.
   * A single $queryRaw joins attendance_entries -> student_enrollments (no cap)
   * grouped by grade_level_id. DISTINCT ON (newest enrolment wins) maps each
   * student to exactly one grade so a student with multiple active enrolments
   * is not double-counted — matching the old Map's one-grade-per-student
   * semantics. Returns a grade-id → rounded-percentage map.
   */
  private async computeAttendanceByGrade(
    tenantId: string,
    gradeIds: string[],
    attendanceScope: ActorOrganizationScope | null = null,
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (gradeIds.length === 0) return result;

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    // Students of schools outside the leadership scope never contribute.
    const organizationFilter = attendanceScope
      ? analyticsOrganizationSql(attendanceScope, 's.organization_id')
      : Prisma.empty;

    const query = Prisma.sql`
      WITH student_grade AS (
        SELECT DISTINCT ON (se.student_id)
               se.student_id,
               se.grade_level_id
        FROM student_enrollments se
        JOIN students s ON s.id = se.student_id AND s.tenant_id = se.tenant_id
        WHERE se.tenant_id = ${tenantId}
          AND se.grade_level_id IN (${Prisma.join(gradeIds)})
          AND se.status IN (${Prisma.join(ENROLLED_STATUSES)})
          AND se.deleted_at IS NULL
          ${organizationFilter}
        ORDER BY se.student_id, se.created_at DESC
      )
      SELECT sg.grade_level_id AS grade_level_id,
             COUNT(*) FILTER (WHERE ${effectiveMarkSql('ae')} = 'present')::int AS present,
             COUNT(*)::int AS total
      FROM attendance_entries ae
      JOIN student_grade sg ON sg.student_id = ae.student_id
      WHERE ae.tenant_id = ${tenantId}
        AND ae.created_at >= ${thirtyDaysAgo}
      GROUP BY sg.grade_level_id
    `;
    const rows = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
      this.prisma.$queryRaw<
        Array<{ grade_level_id: string; present: number; total: number }>
      >(query),
    );

    for (const row of rows) {
      const total = Number(row.total) || 0;
      const present = Number(row.present) || 0;
      result.set(
        row.grade_level_id,
        total > 0 ? Math.round((present / total) * 100) : 0,
      );
    }
    return result;
  }
}
