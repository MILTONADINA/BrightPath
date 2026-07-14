import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildAttendancePattern,
  buildGradeTrends,
  type AttendancePattern,
  type GradePoint,
  type GradeTrend,
} from './analytics-predictive.util';

/**
 * Predictive per-student reads: grade trends over calendar months and
 * attendance-pattern derivation. Every query is tenant-scoped; an absent tenant
 * yields an honest empty result (no fabrication).
 */
@Injectable()
export class AnalyticsPredictiveService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async gradeTrends(
    userId: string,
    studentId: string,
    periods = 6,
  ): Promise<GradeTrend[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.grades.findMany({
      where: { tenant_id: tenantId, student_id: studentId, deleted_at: null },
      select: {
        percentage: true,
        marks_obtained: true,
        max_marks: true,
        created_at: true,
        subjects: { select: { name: true } },
      },
      orderBy: { created_at: 'asc' },
      take: 1000,
    });
    const points: GradePoint[] = rows.map((r) => {
      const pct =
        r.percentage != null
          ? Number(r.percentage)
          : r.max_marks > 0
            ? (Number(r.marks_obtained) / r.max_marks) * 100
            : 0;
      return {
        pct,
        month: r.created_at.toISOString().slice(0, 7),
        subject: r.subjects?.name ?? 'Unknown',
      };
    });
    return buildGradeTrends(points, periods);
  }

  async attendancePatterns(
    userId: string,
    studentId: string,
  ): Promise<AttendancePattern> {
    const empty: AttendancePattern = {
      student_id: studentId,
      pattern_type: 'regular',
      avg_attendance_rate: 0,
      frequent_absence_days: [],
      consecutive_absences: 0,
    };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return empty;
    const rows = await this.prisma.attendance.findMany({
      where: { tenant_id: tenantId, student_id: studentId },
      select: { date: true, status: true },
      orderBy: { date: 'asc' },
      take: 1000,
    });
    return buildAttendancePattern(
      studentId,
      rows.map((r) => ({
        date: r.date.toISOString().slice(0, 10),
        status: r.status.toLowerCase(),
      })),
    );
  }

  /** POST recompute — identical derivation to the GET read. */
  detectPatterns(
    userId: string,
    studentId: string,
  ): Promise<AttendancePattern> {
    return this.attendancePatterns(userId, studentId);
  }
}
