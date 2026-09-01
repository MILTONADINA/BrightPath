import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildAssessmentCoverage } from './grades-academic-reports.util';
import { learnerGradeVisibilityWhere } from './grades-learner-visibility.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';

/** Shape consumed by apps/portal grades/reports.ts `AssessmentCoverage`. */
export interface AssessmentCoverageRow {
  subject_id: string;
  subject_name: string;
  total_assessments: number;
  graded_count: number;
  coverage_rate: number;
}

/** Shape consumed by apps/portal grades/reports.ts `ProgramRequirement`. */
export interface ProgramRequirementRow {
  id: string;
  program_id: string;
  program_name: string;
  category: string;
  min_credits: number;
  required_courses: string[];
  elective_courses: string[];
}

/** Shape consumed by apps/portal students/dashboard-extended `StudentGradeWithAssessment`. */
export interface GradeWithAssessmentRow {
  id: string;
  score: number;
  grade?: string;
  subjects: { id: string; name: string; code?: string };
  assessments: {
    id: string;
    name: string;
    total_marks?: number;
    date?: string;
  } | null;
}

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
      ['teacher', 'admin', 'principal', 'hod', 'registrar', 'director_of_studies'],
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
    const organizationScope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      ['teacher', 'admin', 'principal', 'hod', 'registrar', 'director_of_studies'],
    );
    const programOrganizationWhere = organizationScope.tenantWide
      ? {}
      : { organization_id: { in: organizationScope.organizationIds } };
    // Best-effort filter: apply programId only when it is a real tenant program.
    const filterId =
      programId &&
      (await this.prisma.programs.findFirst({
        where: { id: programId, tenant_id: tenantId, ...programOrganizationWhere },
        select: { id: true },
      }))
        ? programId
        : undefined;
    // INV-TRUTH-004: requirements enumerate every program and course; exhaust
    // both id-keyset reads before splitting core/elective rows in memory.
    const programs = await exhaustIdCursorPages((page) =>
      this.prisma.programs.findMany({
        // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
        where: {
          tenant_id: tenantId,
          ...programOrganizationWhere,
          ...(filterId ? { id: filterId } : {}),
        },
        select: {
          id: true,
          program_name: true,
          program_type: true,
          credit_hours_required: true,
        },
        ...page,
      }),
    );
    const programCourses = programs.length
      ? await exhaustIdCursorPages(
          (page) =>
            this.prisma.program_courses.findMany({
              // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
              where: {
                tenant_id: tenantId,
                program_id: { in: programs.map((program) => program.id) },
                // program_courses has a nullable legacy tenant_id.  Require
                // both the link row and its course to belong to this tenant;
                // service_role does not provide RLS protection for either.
                programs: {
                  is: {
                    tenant_id: tenantId,
                    ...programOrganizationWhere,
                  },
                },
                courses: { is: { tenant_id: tenantId } },
              },
              select: {
                id: true,
                program_id: true,
                is_core: true,
                courses: { select: { course_code: true } },
              },
              ...page,
            }),
          (row) => Number(Boolean(row.courses)),
        )
      : [];
    const coursesByProgram = new Map<string, typeof programCourses>();
    for (const course of programCourses) {
      const rows = coursesByProgram.get(course.program_id) ?? [];
      rows.push(course);
      coursesByProgram.set(course.program_id, rows);
    }
    return programs.map((p) => {
      const courses = coursesByProgram.get(p.id) ?? [];
      return {
        id: p.id,
        program_id: p.id,
        program_name: p.program_name,
        category: p.program_type ?? 'General',
        min_credits: p.credit_hours_required ?? 0,
        required_courses: courses
          .filter((pc) => pc.is_core)
          .map((pc) => pc.courses.course_code),
        elective_courses: courses
          .filter((pc) => !pc.is_core)
          .map((pc) => pc.courses.course_code),
      };
    });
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
    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        student_id: studentId,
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
