import {
  correctedMarkShifts,
  effectiveCount,
} from '../attendance/attendance-effective-mark.helper';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { scanAtRiskStudents } from './advanced-engagement-risk.helper';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';

@Injectable()
export class AdvancedEngagementService {
  constructor(private prisma: PrismaService) {}

  /**
   * Worst-N at-risk students across the tenant's ENTIRE active population.
   *
   * The cap is on the OUTPUT, never the input: the old code scored one arbitrary
   * unordered `take: 100` page of students, so in any school with more than 100
   * active students the rest were never scored (a 40%-attendance student was
   * silently never flagged) and the list churned between refreshes. The scan
   * walks every student in bounded keyset pages, aggregates DB-side, ranks by
   * risk, and discloses the true total on each row (`totalAtRisk`/`limit`).
   */
  async getStudentsAtRisk(userId: string, context?: AnalyticsAccessContext) {
    const user = context
      ? { tenant_id: context.tenantId }
      : await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        });

    if (!user?.tenant_id) return [];

    return scanAtRiskStudents(
      this.prisma,
      user.tenant_id,
      undefined,
      undefined,
      context?.organizationScope,
    );
  }

  async getStudentEngagement(userId: string, context?: AnalyticsAccessContext) {
    const user = context
      ? { tenant_id: context.tenantId }
      : await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        });

    const emptyResult = {
      attendance: {
        score: null,
        change: null,
        trend: null,
        description: 'No attendance data available',
      },
      submissions: {
        score: null,
        change: null,
        trend: null,
        description: 'No graded-work data available',
      },
      participation: {
        score: null,
        change: null,
        trend: null,
        description: 'Participation data is unavailable',
      },
    };

    if (!user?.tenant_id) return emptyResult;

    // Cheap existence probe ONLY (take: 1) — it decides whether the tenant has
    // any active students at all. It must never gate WHICH students count:
    // the old code fed an arbitrary `take: 500` page of ids into every
    // aggregate below, so a school with 900 active students computed its
    // engagement from ~500 of them. The aggregates now select the population
    // with a DB-side relation filter (students.current_status/deleted_at), so
    // they cover EVERY active student with no cap and no id round-trip.
    const students = await this.prisma.students.findMany({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        current_status: 'active',
        ...(context && !context.organizationScope.tenantWide
          ? {
              organization_id: {
                in: context.organizationScope.organizationIds,
              },
            }
          : {}),
      },
      select: { id: true },
      take: 1,
    });

    if ((students || []).length === 0) return emptyResult;

    // students.deleted_at / current_status here are the STUDENT columns
    // (students.deleted_at @db.Timestamptz(6), current_status @db.VarChar(50)),
    // not the entry's — withdrawn/soft-deleted students stay excluded exactly
    // as before, but no student is dropped for being past a page boundary.
    const activeStudentFilter = {
      current_status: 'active',
      deleted_at: null,
      ...(context && !context.organizationScope.tenantWide
        ? {
            organization_id: {
              in: context.organizationScope.organizationIds,
            },
          }
        : {}),
    };
    const attendanceWhere = {
      tenant_id: user.tenant_id,
      students: activeStudentFilter,
    };
    const [storedPresent, totalAttendance, shifts] = await Promise.all([
      this.prisma.attendance_entries.count({
        where: { ...attendanceWhere, status: 'present' },
      }),
      this.prisma.attendance_entries.count({ where: attendanceWhere }),
      correctedMarkShifts(this.prisma, user.tenant_id, attendanceWhere),
    ]);
    const presentCount = effectiveCount(storedPresent, shifts, 'present');
    const attendanceScore =
      totalAttendance > 0 ? (presentCount / totalAttendance) * 100 : null;

    // "Submissions" = graded work performance. Use the normalized percentage,
    // not raw marks_obtained (whose max differs by assessment), over the full
    // active population.
    const gradeAgg = await this.prisma.grades.aggregate({
      _avg: { percentage: true },
      _count: { _all: true },
      where: {
        deleted_at: null,
        tenant_id: user.tenant_id,
        students: activeStudentFilter,
      },
    });

    const gradedCount = gradeAgg._count._all;
    const averagePercentage = gradeAgg._avg.percentage;
    const numericAverage = Number(averagePercentage);
    const submissionScore =
      gradedCount > 0 &&
      averagePercentage !== null &&
      Number.isFinite(numericAverage)
        ? numericAverage
        : null;

    return {
      attendance: {
        score: attendanceScore === null ? null : Math.round(attendanceScore),
        // No prior-period snapshot is stored. A high current score is not an
        // upward trend, so delta/trend remain explicitly unavailable.
        change: null,
        trend: null,
        description:
          attendanceScore === null
            ? 'No attendance records available'
            : `Present in ${presentCount}/${totalAttendance} attendance entries`,
      },
      submissions: {
        score: submissionScore === null ? null : Math.round(submissionScore),
        change: null,
        trend: null,
        description:
          submissionScore === null
            ? 'No graded-work records available'
            : `${gradedCount} graded records (avg ${Math.round(submissionScore)}%)`,
      },
      participation: {
        // Membership in an activity is not a defensible 0-100 participation
        // score: there is no expected-opportunity denominator or observation
        // stream in the current domain. Keep it out of the measured headline.
        score: null,
        change: null,
        trend: null,
        description: 'Participation data is unavailable',
      },
    };
  }
}
