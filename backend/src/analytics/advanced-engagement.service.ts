import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { computeAtRiskStudents } from './engagement-risk.util';

@Injectable()
export class AdvancedEngagementService {
  constructor(private prisma: PrismaService) {}

  async getStudentsAtRisk(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) return [];

    const students = await this.prisma.students.findMany({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        current_status: 'active',
      },
      include: { profiles: { select: { full_name: true } } },
      take: 100,
    });

    const studentIds = students.map((s) => s.id);

    // Aggregate each student's FULL grade/attendance set DB-side. A single global
    // take:500 window silently dropped every row for students past the cap, so
    // their average collapsed to 0 and they were false-flagged 'Low academic
    // performance'. groupBy computes per-student figures over every matching row
    // with no cap; computeAtRiskStudents scores each student from their own data.
    const [gradeAgg, attendanceAgg] = await Promise.all([
      this.prisma.grades.groupBy({
        by: ['student_id'],
        where: { deleted_at: null, student_id: { in: studentIds } },
        _avg: { marks_obtained: true },
      }),
      this.prisma.attendance_entries.groupBy({
        by: ['student_id', 'status'],
        where: { student_id: { in: studentIds } },
        _count: { _all: true },
      }),
    ]);

    return computeAtRiskStudents(students, gradeAgg, attendanceAgg);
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

    const students = await this.prisma.students.findMany({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        current_status: 'active',
      },
      select: { id: true },
      take: 500,
    });

    const studentIds = (students || []).map((s) => s.id);
    if (studentIds.length === 0) return emptyResult;

    // Count present/total attendance over the FULL matching set DB-side. A
    // take:500 page of a large tenant is an arbitrary, often-unordered sample
    // that skews the rate; count() aggregates every row with no cap.
    const attendanceWhere = {
      tenant_id: user.tenant_id,
      student_id: { in: studentIds },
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
        student_id: { in: studentIds },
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
