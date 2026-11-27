import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildAssessmentCoverage } from './grades-academic-reports.util';
import { learnerGradeVisibilityWhere } from './grades-learner-visibility.helper';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { buildProgramRequirements } from './grades-academic-reports-program.helper';
import {
  AssessmentCoverageRow,
  GradeWithAssessmentRow,
  ProgramRequirementRow,
} from './grades-academic-reports.types';

export type {
  AssessmentCoverageRow,
  GradeWithAssessmentRow,
  ProgramRequirementRow,
} from './grades-academic-reports.types';

/**
 * Read models for the tertiary academic report surfaces: per-subject assessment
 * coverage, program (course) requirements, and a student's most recent graded
 * assessments. Tenant is resolved from the caller; every read is tenant-scoped.
 */
@Injectable()
export class GradesAcademicReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Per-subject count of assessments vs. those with at least one grade.
   * Delegates to a DB-side full-set aggregation (see the util) so tenants with
   * more than a few thousand assessments are not undercounted by a sample cap.
   */
  async assessmentCoverage(
    userId: string,
    classId?: string,
  ): Promise<AssessmentCoverageRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const organizationScope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      [
        'teacher',
        'admin',
        'principal',
        'hod',
        'registrar',
        'director_of_studies',
      ],
    );
    return buildAssessmentCoverage(
      this.prisma,
      tenantId,
      classId,
      organizationScope,
    );
  }

  /** Derives a requirement row per tenant program from program_courses. */
  async programRequirements(
    userId: string,
    programId?: string,
  ): Promise<ProgramRequirementRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    return buildProgramRequirements(this.prisma, userId, tenantId, programId);
  }

  /** A student's most recent graded assessments (subject + assessment detail). */
  async recentGradesWithAssessments(
    userId: string,
    studentId: string,
    limit = 5,
    learnerOnly = false,
  ): Promise<GradeWithAssessmentRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    // Staff reads are confined to the caller's school (INV-TENANCY-013); a
    // guardian/student read is decided by its relationship at the route guard.
    const schoolWhere = learnerOnly
      ? {}
      : await gradeStaffSchoolWhere(this.prisma, tenantId, userId);
    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        student_id: studentId,
        ...schoolWhere,
        ...learnerGradeVisibilityWhere(learnerOnly),
      },
      select: {
        id: true,
        marks_obtained: true,
        letter_grade: true,
        subjects: { select: { id: true, name: true, code: true } },
        assessments: {
          select: {
            id: true,
            name: true,
            max_marks: true,
            date: true,
            due_date: true,
          },
        },
      },
      orderBy: { entered_at: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    return grades.map((g) => ({
      id: g.id,
      score: Number(g.marks_obtained),
      grade: g.letter_grade ?? undefined,
      subjects: {
        id: g.subjects?.id ?? '',
        name: g.subjects?.name ?? 'Subject',
        code: g.subjects?.code ?? undefined,
      },
      assessments: g.assessments
        ? {
            id: g.assessments.id,
            name: g.assessments.name,
            total_marks: g.assessments.max_marks,
            date: (g.assessments.date ?? g.assessments.due_date)?.toISOString(),
          }
        : null,
    }));
  }
}
