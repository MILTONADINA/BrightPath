import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CalculateGpaDto } from './dto/calculate-gpa.dto';
import {
  calculateGpaSummary,
  round2,
  type AcademicPerformanceResult,
  type GpaRecordRow,
  type StudentGpaResult,
} from './grades-academic.helper';
import { NO_DECISION } from './academic-standing-decision.helper';
import { loadGradeRanges } from './grades-scale.helper';
import {
  exhaustIdCursorPages,
  loadCompleteGpaRows,
} from './grades-complete-read.helper';
import {
  resolveCurrentStudentId,
  resolveProfileTenantId,
} from './grades-current-student.helper';
import { subjectPerformance } from './grades-academic-performance.helper';
import {
  gradeStaffSchoolWhere,
  gradeStaffStudentWhere,
} from './grades-read-authorization.helper';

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
    learnerOnly: boolean,
  ): Promise<GpaRecordRow[]> {
    const tenantId = await resolveProfileTenantId(this.prisma, userId);
    if (!tenantId) return [];
    // INV-TENANCY-013: a staff read is confined to the caller's schools; a
    // learner read is decided by ParentChildGuard / self resolution.
    const schoolWhere = learnerOnly
      ? {}
      : {
          students: (await gradeStaffSchoolWhere(this.prisma, tenantId, userId))
            .students,
        };
    // INV-TRUTH-004: gpaRecords promises every program record; exhaust pages
    // before mapping standings instead of presenting 1000 as a complete set.
    const rows = await exhaustIdCursorPages((page) =>
      this.prisma.student_program_enrollments.findMany({
        // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
        where: {
          tenant_id: tenantId,
          student_id: studentId,
          ...schoolWhere,
          ...(onlyActive ? { status: 'active' } : {}),
        },
        select: { id: true, cumulative_gpa: true, total_credits_earned: true },
        ...page,
      }),
    );
    // FR-023: standing is the learner's latest recorded decision, never a GPA band.
    const standing = await this.latestStandingCode(tenantId, studentId);
    return rows.map((r) => {
      const gpa = round2(Number(r.cumulative_gpa ?? 0));
      const credits = r.total_credits_earned ?? 0;
      return {
        id: r.id,
        gpa_type: 'cumulative' as const,
        gpa,
        credits,
        credits_earned: credits,
        academic_standing: standing,
      };
    });
  }

  private async latestStandingCode(
    tenantId: string,
    studentId: string,
  ): Promise<string> {
    const row = await this.prisma.academic_standing_decisions.findFirst({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: { decision_no: 'desc' },
      select: { standing_code: true },
    });
    return row?.standing_code ?? NO_DECISION;
  }

  /** All stored program GPA records for the student. */
  gpaRecords(
    userId: string,
    studentId: string,
    learnerOnly = false,
  ): Promise<GpaRecordRow[]> {
    return this.programGpas(userId, studentId, false, learnerOnly);
  }

  async myGpaRecords(userId: string): Promise<GpaRecordRow[]> {
    return this.programGpas(
      userId,
      await resolveCurrentStudentId(this.prisma, userId),
      false,
      true,
    );
  }

  /** Only the student's active-program GPA records (current standing). */
  currentGpa(
    userId: string,
    studentId: string,
    learnerOnly = false,
  ): Promise<GpaRecordRow[]> {
    return this.programGpas(userId, studentId, true, learnerOnly);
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
    // INV-TENANCY-013 (ADR-006): the student id is caller-supplied; a learner
    // outside the caller's schools is the same 404 as a missing one, and the
    // reduced enrolment rows carry the same school predicate.
    const students = await gradeStaffStudentWhere(
      this.prisma,
      tenantId,
      userId,
    );
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, ...students },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    // INV-TRUTH-004: loadCompleteGpaRows follows every page before reduction.
    const rows = await loadCompleteGpaRows(this.prisma, tenantId, studentId, {
      students,
    });
    const summary = calculateGpaSummary(
      rows,
      dto.termId,
      await loadGradeRanges(this.prisma, tenantId, student.organization_id),
    );
    return {
      student_id: studentId,
      cumulative_gpa: summary.cumulativeGpa,
      total_credits: summary.totalCredits,
      total_grade_points: summary.totalGradePoints,
      ...(dto.termId ? { term_gpa: summary.termGpa } : {}),
    };
  }

  /** Per-term subject performance summary (no rank — FR-001). */
  performance(
    userId: string,
    studentId: string,
    termId?: string,
    learnerOnly = false,
  ): Promise<AcademicPerformanceResult> {
    return subjectPerformance(
      this.prisma,
      userId,
      studentId,
      termId,
      learnerOnly,
    );
  }
}
