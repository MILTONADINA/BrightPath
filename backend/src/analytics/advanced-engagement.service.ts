import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { scanAtRiskStudents } from './advanced-engagement-risk.helper';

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
  async getStudentsAtRisk(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) return [];

    return scanAtRiskStudents(this.prisma, user.tenant_id);
  }

  async getStudentEngagement(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    const emptyResult = {
      attendance: { score: 0, change: 0, trend: 'stable', description: '' },
      submissions: { score: 0, change: 0, trend: 'stable', description: '' },
      participation: { score: 0, change: 0, trend: 'stable', description: '' },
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
    };
    const attendanceWhere = {
      tenant_id: user.tenant_id,
      students: activeStudentFilter,
    };
    const [presentCount, totalAttendance] = await Promise.all([
      this.prisma.attendance_entries.count({
        where: { ...attendanceWhere, status: 'present' },
      }),
      this.prisma.attendance_entries.count({ where: attendanceWhere }),
    ]);
    const attendanceScore =
      totalAttendance > 0 ? (presentCount / totalAttendance) * 100 : 0;

    // "Submissions" = graded work performance. Average marks_obtained over the
    // full set DB-side rather than a capped page; never fabricate the score.
    const gradeAgg = await this.prisma.grades.aggregate({
      _avg: { marks_obtained: true },
      _count: { _all: true },
      where: {
        deleted_at: null,
        tenant_id: user.tenant_id,
        students: activeStudentFilter,
      },
    });

    const gradedCount = gradeAgg._count._all;
    const submissionScore =
      gradedCount > 0 ? Number(gradeAgg._avg.marks_obtained) || 0 : 0;

    return {
      attendance: {
        score: Math.round(attendanceScore),
        change: 0,
        trend: attendanceScore > 85 ? 'up' : 'stable',
        description: `Present ${presentCount}/${totalAttendance} days`,
      },
      submissions: {
        score: Math.round(submissionScore),
        // No prior-period snapshot is stored, so change/trend cannot be
        // derived — report a flat, honest baseline instead of fixed deltas.
        change: 0,
        trend: 'stable',
        description: `${gradedCount} graded records (avg ${Math.round(submissionScore)}%)`,
      },
      participation: {
        // No participation data source exists yet. Report an honest zero
        // rather than a fabricated 78/-2.
        score: 0,
        change: 0,
        trend: 'stable',
        description: 'No participation data source',
      },
    };
  }
}
