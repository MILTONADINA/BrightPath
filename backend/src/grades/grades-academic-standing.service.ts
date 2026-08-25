import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CalculateGpaDto } from './dto/calculate-gpa.dto';
import {
  calculateGpaSummary,
  round2,
  standingFromGpa,
  type AcademicPerformanceResult,
  type GpaRecordRow,
  type StudentGpaResult,
} from './grades-academic.helper';
import {
  calculateLetterGrade,
  loadGradeRanges,
  maxScalePoints,
} from './grades-scale.helper';
import {
  currentStudentGradeWhere,
  learnerGradeVisibilityWhere,
} from './grades-learner-visibility.helper';
import {
  exhaustIdCursorPages,
  loadCompleteGpaRows,
} from './grades-complete-read.helper';
import {
  resolveCurrentStudentId,
  resolveProfileTenantId,
} from './grades-current-student.helper';

const PASS_MARK = 50;

/**
 * Academic-standing surfaces: stored per-program GPA records, a live GPA from
 * course enrollments, and a per-term performance summary (tenant-scoped).
 */
@Injectable()
export class GradesAcademicStandingService {
  constructor(private readonly prisma: PrismaService) {}

  private async programGpas(
    userId: string,
    studentId: string,
    onlyActive: boolean,
  ): Promise<GpaRecordRow[]> {
    const tenantId = await resolveProfileTenantId(this.prisma, userId);
    if (!tenantId) return [];
    // INV-TRUTH-004: gpaRecords promises every program record; exhaust pages
    // before mapping standings instead of presenting 1000 as a complete set.
    const rows = await exhaustIdCursorPages((page) =>
      this.prisma.student_program_enrollments.findMany({
        // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
        where: {
          tenant_id: tenantId,
          student_id: studentId,
          ...(onlyActive ? { status: 'active' } : {}),
        },
        select: { id: true, cumulative_gpa: true, total_credits_earned: true },
        ...page,
      }),
    );
    // Standing bands are fractions of the tenant's scale, so the scale maximum
    // has to be loaded before any of them can be applied.
    const scaleMax = maxScalePoints(
      await loadGradeRanges(this.prisma, tenantId),
    );
    return rows.map((r) => {
      const gpa = round2(Number(r.cumulative_gpa ?? 0));
      const credits = r.total_credits_earned ?? 0;
      return {
        id: r.id,
        gpa_type: 'cumulative' as const,
        gpa,
        credits,
        credits_earned: credits,
        academic_standing: standingFromGpa(gpa, scaleMax),
      };
    });
  }

  /** All stored program GPA records for the student. */
  gpaRecords(userId: string, studentId: string): Promise<GpaRecordRow[]> {
    return this.programGpas(userId, studentId, false);
  }

  async myGpaRecords(userId: string): Promise<GpaRecordRow[]> {
    return this.programGpas(
      userId,
      await resolveCurrentStudentId(this.prisma, userId),
      false,
    );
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
    const tenantId = await resolveProfileTenantId(this.prisma, userId);
    if (!tenantId) return empty;
    // INV-TRUTH-004: loadCompleteGpaRows follows every page before reduction.
    const rows = await loadCompleteGpaRows(this.prisma, tenantId, studentId);
    const summary = calculateGpaSummary(
      rows,
      dto.termId,
      await loadGradeRanges(this.prisma, tenantId),
    );
    return {
      student_id: studentId,
      cumulative_gpa: summary.cumulativeGpa,
      total_credits: summary.totalCredits,
      total_grade_points: summary.totalGradePoints,
      ...(dto.termId ? { term_gpa: summary.termGpa } : {}),
    };
  }

  /** Per-term subject performance summary with class rank. */
  async performance(
    userId: string,
    studentId: string,
    termId?: string,
    learnerOnly = false,
  ): Promise<AcademicPerformanceResult> {
    const empty: AcademicPerformanceResult = {
      average: 0,
      averageGrade: '-',
      totalSubjects: 0,
      passedSubjects: 0,
    };
    const tenantId = await resolveProfileTenantId(this.prisma, userId);
    if (!tenantId) return empty;
    const where = {
      deleted_at: null,
      tenant_id: tenantId,
      student_id: studentId,
      ...learnerGradeVisibilityWhere(learnerOnly),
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
        ...learnerGradeVisibilityWhere(learnerOnly),
        ...currentStudentGradeWhere(),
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
