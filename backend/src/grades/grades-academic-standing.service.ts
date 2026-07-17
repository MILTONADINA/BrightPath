import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CalculateGpaDto } from './dto/calculate-gpa.dto';
import {
  letterToPoints,
  round2,
  standingFromGpa,
  type AcademicPerformanceResult,
  type GpaRecordRow,
  type StudentGpaResult,
} from './grades-academic.helper';
import { calculateLetterGrade, loadGradeRanges } from './grades-scale.helper';

const PASS_MARK = 50;

/**
 * Academic-standing surfaces: stored per-program GPA records, a live GPA from
 * course enrollments, and a per-term performance summary (tenant-scoped).
 */
@Injectable()
export class GradesAcademicStandingService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private async programGpas(
    userId: string,
    studentId: string,
    onlyActive: boolean,
  ): Promise<GpaRecordRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.student_program_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        ...(onlyActive ? { status: 'active' } : {}),
      },
      select: { id: true, cumulative_gpa: true, total_credits_earned: true },
      take: 1000,
    });
    return rows.map((r) => {
      const gpa = round2(Number(r.cumulative_gpa ?? 0));
      const credits = r.total_credits_earned ?? 0;
      return {
        id: r.id,
        gpa_type: 'cumulative' as const,
        gpa,
        credits,
        credits_earned: credits,
        academic_standing: standingFromGpa(gpa),
      };
    });
  }

  /** All stored program GPA records for the student. */
  gpaRecords(userId: string, studentId: string): Promise<GpaRecordRow[]> {
    return this.programGpas(userId, studentId, false);
  }

  /** Only the student's active-program GPA records (current standing). */
  currentGpa(userId: string, studentId: string): Promise<GpaRecordRow[]> {
    return this.programGpas(userId, studentId, true);
  }

  /** Live GPA computed from course enrollments (grade + credits). */
  async calculateGpa(
    userId: string,
    studentId: string,
    dto: CalculateGpaDto,
  ): Promise<StudentGpaResult> {
    const empty: StudentGpaResult = {
      student_id: studentId,
      cumulative_gpa: 0,
      total_credits: 0,
      total_grade_points: 0,
    };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return empty;
    const rows = await this.prisma.student_course_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        grade: { not: null },
      },
      select: {
        grade: true,
        credits_earned: true,
        semester_id: true,
        courses: { select: { credit_hours: true } },
      },
      take: 1000,
    });
    let totalCredits = 0;
    let totalPoints = 0;
    let termCredits = 0;
    let termPoints = 0;
    for (const r of rows) {
      const points = letterToPoints(r.grade);
      if (points == null) continue;
      const credits = Number(r.credits_earned ?? r.courses?.credit_hours ?? 0);
      if (credits <= 0) continue;
      totalCredits += credits;
      totalPoints += points * credits;
      if (dto.termId && r.semester_id === dto.termId) {
        termCredits += credits;
        termPoints += points * credits;
      }
    }
    return {
      student_id: studentId,
      cumulative_gpa: totalCredits ? round2(totalPoints / totalCredits) : 0,
      total_credits: totalCredits,
      total_grade_points: round2(totalPoints),
      ...(dto.termId
        ? { term_gpa: termCredits ? round2(termPoints / termCredits) : 0 }
        : {}),
    };
  }

  /** Per-term subject performance summary with class rank. */
  async performance(
    userId: string,
    studentId: string,
    termId?: string,
  ): Promise<AcademicPerformanceResult> {
    const empty: AcademicPerformanceResult = {
      average: 0,
      averageGrade: '-',
      totalSubjects: 0,
      passedSubjects: 0,
    };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return empty;
    const where = {
      deleted_at: null,
      tenant_id: tenantId,
      student_id: studentId,
      ...(termId ? { term_id: termId } : {}),
    };
    // Per-subject average over the FULL set (no take cap) → exact distinct
    // subject + pass counts even past the old 1000-row page.
    const bySubject = await this.prisma.grades.groupBy({
      by: ['subject_id'],
      where,
      _avg: { percentage: true },
    });
    if (!bySubject.length) return empty;
    const agg = await this.prisma.grades.aggregate({
      where,
      _avg: { percentage: true },
    });
    const average = round2(Number(agg._avg.percentage ?? 0) || 0);
    const passedSubjects = bySubject.filter(
      (s) => (Number(s._avg.percentage ?? 0) || 0) >= PASS_MARK,
    ).length;
    const ranges = await loadGradeRanges(this.prisma, tenantId);
    // Distinct class sections for this student over the FULL set → peer cohort.
    const sections = await this.prisma.grades.groupBy({
      by: ['class_section_id'],
      where,
    });
    const classSectionIds = sections.map((s) => s.class_section_id);
    const peers = await this.prisma.grades.groupBy({
      by: ['student_id'],
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        class_section_id: { in: classSectionIds },
        ...(termId ? { term_id: termId } : {}),
      },
      _avg: { percentage: true },
    });
    const peerAvgs = peers.map((p) => Number(p._avg.percentage ?? 0));
    const classAverage = peerAvgs.length
      ? round2(peerAvgs.reduce((s, x) => s + x, 0) / peerAvgs.length)
      : undefined;
    const rank = peerAvgs.filter((x) => x > average).length + 1;
    return {
      average,
      averageGrade: calculateLetterGrade(average, ranges),
      totalSubjects: bySubject.length,
      passedSubjects,
      rank,
      classAverage,
    };
  }
}
