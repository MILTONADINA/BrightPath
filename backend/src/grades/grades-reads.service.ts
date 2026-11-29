import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  currentStudentGradeWhere,
  learnerGradeVisibilityWhere,
} from './grades-learner-visibility.helper';
import {
  listStudentGradesPage,
  StudentGradesPageQuery,
} from './grades-student-pagination.helper';
import { resolveAssessmentPassThreshold } from '../assessments/assessment-pass-threshold.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import {
  assertStudentGradeAccess,
  assertStudentGradeAccessScoped,
  gradeReadScopeWhere,
  type GradeReadCaller,
} from './grades-read-authorization.helper';

export interface GradesReadFilters {
  studentId?: string;
  subjectId?: string;
  classId?: string;
  termId?: string;
  assessmentId?: string;
  page?: number;
  limit?: number;
  learnerOnly?: boolean;
}

// Read paths extracted from GradesCrudService for Q-10: list with
// optional filters, per-student fetch, and the lightweight statistics
// aggregator. None of these mutate state or call audit; the only
// dependency is PrismaService.

@Injectable()
export class GradesReadsService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    filters?: GradesReadFilters,
    caller?: GradeReadCaller,
  ) {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 25;
    if (caller && filters?.studentId) {
      await assertStudentGradeAccess(
        this.prisma,
        tenantId,
        filters.studentId,
        caller,
      );
    }
    const where: Prisma.gradesWhereInput = {
      ...(caller
        ? await gradeReadScopeWhere(this.prisma, tenantId, caller)
        : { tenant_id: tenantId }),
      deleted_at: null,
      // R64: exclude grades whose STUDENT was soft-deleted. Student soft-delete
      // cascades to enrollments, NOT grades, so a withdrawn student's grade rows
      // stay deleted_at=null and would otherwise reappear in the gradebook list
      // (with name/admission_number) and inflate meta.total. Applies to both the
      // findMany and the count below (same `where`).
      students: { deleted_at: null },
      ...learnerGradeVisibilityWhere(filters?.learnerOnly === true),
    };
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.subjectId) where.subject_id = filters.subjectId;
    if (filters?.classId) where.class_section_id = filters.classId;
    if (filters?.termId) where.term_id = filters.termId;
    if (filters?.assessmentId) where.assessment_id = filters.assessmentId;

    const [data, total] = await Promise.all([
      this.prisma.grades.findMany({
        where,
        include: {
          students: {
            select: {
              id: true,
              admission_number: true,
              first_name: true,
              last_name: true,
            },
          },
          subjects: { select: { id: true, name: true, code: true } },
        },
        orderBy: [
          { entered_at: 'desc' },
          { created_at: 'desc' },
          { id: 'desc' },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.grades.count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  async findByStudent(
    studentId: string,
    tenantId: string,
    termId?: string,
    learnerOnly = false,
    pagination: StudentGradesPageQuery = {},
    caller?: GradeReadCaller,
  ) {
    let organizationId: string | null = null;
    if (caller) {
      ({ organizationId } = await assertStudentGradeAccessScoped(
        this.prisma,
        tenantId,
        studentId,
        caller,
      ));
    }
    const where: Prisma.gradesWhereInput = {
      student_id: studentId,
      tenant_id: tenantId,
      // FR-016: the grade ROW's own school leaf is predicated too, so a row
      // stamped with another school can never ride along on the relationship.
      ...(organizationId ? { organization_id: organizationId } : {}),
      deleted_at: null,
      ...learnerGradeVisibilityWhere(learnerOnly),
    };
    if (termId) where.term_id = termId;
    // The page helper retains the enriched subjects + assessments{terms} shape
    // used by Student Details and parent/student history views.
    return listStudentGradesPage(this.prisma, where, pagination);
  }

  async getGradeStatistics(
    tenantId: string,
    classId: string,
    subjectId: string,
    assessmentId: string,
    caller?: GradeReadCaller,
  ) {
    const callerWhere = caller
      ? await gradeReadScopeWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    // INV-TRUTH-004: these statistics claim cohort-wide count/extrema/pass rate,
    // so exhaust every keyset page instead of reducing a capped 500-row sample.
    const grades = await exhaustIdCursorPages((page) =>
      this.prisma.grades.findMany({
        // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
        where: {
          deleted_at: null,
          ...callerWhere,
          class_section_id: classId,
          subject_id: subjectId,
          assessment_id: assessmentId,
          assessments: { deleted_at: null },
          ...currentStudentGradeWhere(),
        },
        select: {
          id: true,
          marks_obtained: true,
          max_marks: true,
          assessments: {
            select: {
              passing_marks: true,
              max_marks: true,
              organization_id: true,
            },
          },
        },
        ...page,
      }),
    );
    if (grades.length === 0)
      return { count: 0, average: 0, passRate: 0, highest: 0, lowest: 0 };
    const marks = grades.map((g) => Number(g.marks_obtained));
    const total = marks.reduce((acc, m) => acc + m, 0);
    // assessments-11: the assessment's own passing_marks is the threshold; with
    // none configured no pass rate is reported (never an invented 50%).
    const threshold = await resolveAssessmentPassThreshold(
      this.prisma,
      tenantId,
      grades[0].assessments ?? {},
    );
    const passed = threshold.configured
      ? grades.filter((g) => Number(g.marks_obtained) >= threshold.marks).length
      : 0;
    return {
      count: grades.length,
      average: Math.round((total / grades.length) * 100) / 100,
      passRate: threshold.configured
        ? Math.round((passed / grades.length) * 100)
        : null,
      passThreshold: threshold.configured ? threshold.marks : null,
      passThresholdConfigured: threshold.configured,
      highest: Math.max(...marks),
      lowest: Math.min(...marks),
    };
  }
}
