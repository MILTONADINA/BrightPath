import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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

  /** Per-subject count of assessments vs. those with at least one grade. */
  async assessmentCoverage(
    userId: string,
    classId?: string,
  ): Promise<AssessmentCoverageRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const assessments = await this.prisma.assessments.findMany({
      where: {
        tenant_id: tenantId,
        subject_id: { not: null },
        ...(classId ? { class_section_id: classId } : {}),
      },
      select: {
        id: true,
        subject_id: true,
        subjects: { select: { name: true } },
      },
      take: 1000,
    });
    if (!assessments.length) return [];
    const gradedGroups = await this.prisma.grades.groupBy({
      by: ['assessment_id'],
      where: { deleted_at: null, tenant_id: tenantId },
    });
    const gradedIds = new Set(gradedGroups.map((g) => g.assessment_id));
    const bySubject = new Map<string, AssessmentCoverageRow>();
    for (const a of assessments) {
      if (!a.subject_id) continue;
      const row = bySubject.get(a.subject_id) ?? {
        subject_id: a.subject_id,
        subject_name: a.subjects?.name ?? 'Subject',
        total_assessments: 0,
        graded_count: 0,
        coverage_rate: 0,
      };
      row.total_assessments += 1;
      if (gradedIds.has(a.id)) row.graded_count += 1;
      bySubject.set(a.subject_id, row);
    }
    return [...bySubject.values()].map((r) => ({
      ...r,
      coverage_rate: r.total_assessments
        ? Math.round((r.graded_count / r.total_assessments) * 100)
        : 0,
    }));
  }

  /** Derives a requirement row per tenant program from program_courses. */
  async programRequirements(
    userId: string,
    programId?: string,
  ): Promise<ProgramRequirementRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    // Best-effort filter: apply programId only when it is a real tenant program.
    const filterId =
      programId &&
      (await this.prisma.programs.findFirst({
        where: { id: programId, tenant_id: tenantId },
        select: { id: true },
      }))
        ? programId
        : undefined;
    const programs = await this.prisma.programs.findMany({
      where: { tenant_id: tenantId, ...(filterId ? { id: filterId } : {}) },
      select: {
        id: true,
        program_name: true,
        program_type: true,
        credit_hours_required: true,
        program_courses: {
          select: { is_core: true, courses: { select: { course_code: true } } },
          take: 500,
        },
      },
      take: 500,
    });
    return programs.map((p) => ({
      id: p.id,
      program_id: p.id,
      program_name: p.program_name,
      category: p.program_type ?? 'General',
      min_credits: p.credit_hours_required ?? 0,
      required_courses: p.program_courses
        .filter((pc) => pc.is_core)
        .map((pc) => pc.courses.course_code),
      elective_courses: p.program_courses
        .filter((pc) => !pc.is_core)
        .map((pc) => pc.courses.course_code),
    }));
  }

  /** A student's most recent graded assessments (subject + assessment detail). */
  async recentGradesWithAssessments(
    userId: string,
    studentId: string,
    limit = 5,
  ): Promise<GradeWithAssessmentRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const grades = await this.prisma.grades.findMany({
      where: { deleted_at: null, tenant_id: tenantId, student_id: studentId },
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
