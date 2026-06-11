import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
      where: { tenant_id: user.tenant_id, current_status: 'active' },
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

    const gradesByStudent = new Map<string, typeof allGrades>();
    for (const g of allGrades) {
      if (!gradesByStudent.has(g.student_id)) {
        gradesByStudent.set(g.student_id, []);
      }
      gradesByStudent.get(g.student_id)!.push(g);
    }

    const attendanceByStudent = new Map<string, typeof allAttendance>();
    for (const a of allAttendance) {
      if (!attendanceByStudent.has(a.student_id)) {
        attendanceByStudent.set(a.student_id, []);
      }
      attendanceByStudent.get(a.student_id)!.push(a);
    }

    const atRiskStudents: {
      id: string;
      name: string;
      admissionNumber: string;
      class: string;
      riskScore: number;
      riskLevel: 'high' | 'medium' | 'low';
      reasons: string[];
      averageGrade: number;
      attendanceRate: number;
    }[] = [];

    for (const student of students) {
      const grades = (gradesByStudent.get(student.id) || []).slice(0, 10);
      const avgScore =
        grades.length > 0
          ? grades.reduce(
              (sum, g) => sum + (Number(g.marks_obtained) || 0),
              0,
            ) / grades.length
          : 0;

      const attendance = (attendanceByStudent.get(student.id) || []).slice(
        0,
        30,
      );
      const presentCount = attendance.filter(
        (a) => a.status === 'present',
      ).length;
      const attendanceRate =
        attendance.length > 0 ? (presentCount / attendance.length) * 100 : 100;

      let riskScore = 0;
      const reasons: string[] = [];

      if (avgScore < 50) {
        riskScore += 40;
        reasons.push('Low academic performance');
      } else if (avgScore < 60) {
        riskScore += 20;
        reasons.push('Below average grades');
      }

      if (attendanceRate < 75) {
        riskScore += 40;
        reasons.push('Poor attendance');
      } else if (attendanceRate < 85) {
        riskScore += 20;
        reasons.push('Declining attendance');
      }

      if (riskScore < 40) continue;

      atRiskStudents.push({
        id: student.id,
        name: student.profiles?.full_name || 'Unknown',
        admissionNumber: student.admission_number || 'N/A',
        class: 'Unknown',
        riskScore: Math.min(100, riskScore),
        riskLevel:
          riskScore >= 70 ? 'high' : riskScore >= 50 ? 'medium' : 'low',
        reasons,
        averageGrade: Math.round(avgScore),
        attendanceRate: Math.round(attendanceRate),
      });
    }

    return atRiskStudents.sort((a, b) => b.riskScore - a.riskScore);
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
      where: { tenant_id: user.tenant_id, current_status: 'active' },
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
