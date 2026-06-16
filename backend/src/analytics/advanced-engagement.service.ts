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

    const allGrades = await this.prisma.grades.findMany({
      where: { deleted_at: null, student_id: { in: studentIds } },
      orderBy: { created_at: 'desc' },
      select: { student_id: true, marks_obtained: true, created_at: true },
      take: 500,
    });

    const allAttendance = await this.prisma.attendance_entries.findMany({
      where: { student_id: { in: studentIds } },
      orderBy: { created_at: 'desc' },
      select: { student_id: true, status: true, created_at: true },
      take: 500,
    });

    return computeAtRiskStudents(students, allGrades, allAttendance);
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

    const attendance = await this.prisma.attendance_entries.findMany({
      where: { tenant_id: user.tenant_id, student_id: { in: studentIds } },
      select: { status: true },
      take: 500,
    });

    const presentCount = attendance.filter(
      (a) => a.status === 'present',
    ).length;
    const attendanceScore =
      attendance.length > 0 ? (presentCount / attendance.length) * 100 : 0;

    // "Submissions" = graded work performance. Compute a real average from
    // marks_obtained rather than a fixed 85; never fabricate the score.
    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        tenant_id: user.tenant_id,
        student_id: { in: studentIds },
      },
      select: { marks_obtained: true },
      take: 500,
    });

    const gradedCount = grades.length;
    const submissionScore =
      gradedCount > 0
        ? grades.reduce((sum, g) => sum + (Number(g.marks_obtained) || 0), 0) /
          gradedCount
        : 0;

    return {
      attendance: {
        score: Math.round(attendanceScore),
        change: 0,
        trend: attendanceScore > 85 ? 'up' : 'stable',
        description: `Present ${presentCount}/${attendance.length} days`,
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
