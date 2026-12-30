import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  examAssessmentScopeWhere,
  examPersonScopeWhere,
} from './exams-scope.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { getGradeCompleteness } from './exams-completeness.helper';
import { requireExamFilters } from './exams-filter-scope.helper';

// Grade-completeness analysis extracted from ExamsReportsService for Q-10.
// Both methods answer "for these assessments, which students/classes
// have been graded?" — `getGradeCompleteness` aggregates per
// assessment × class-section × subject; `getMissingGrades` lists the
// per-student gaps for one assessment + subject + class.

@Injectable()
export class ExamsCompletenessService {
  constructor(private prisma: PrismaService) {}

  async getGradeCompleteness(
    tenantId: string,
    scope: ActorOrganizationScope,
    termId: string,
  ) {
    await requireExamFilters(this.prisma, tenantId, scope, { termId });
    return getGradeCompleteness(this.prisma, tenantId, scope, termId);
  }

  async getMissingGrades(
    tenantId: string,
    scope: ActorOrganizationScope,
    assessmentId: string,
    subjectId: string,
    classSectionId: string,
  ) {
    await requireExamFilters(this.prisma, tenantId, scope, {
      subjectId,
      sectionId: classSectionId,
    });
    const assessment = await this.prisma.assessments.findFirst({
      where: {
        id: assessmentId,
        tenant_id: tenantId,
        ...examAssessmentScopeWhere(scope),
      },
      select: { term_id: true },
    });
    if (!assessment?.term_id) {
      throw new NotFoundException('Assessment or assessment term not found');
    }
    // FULL graded set (no take:100 sample). The old capped findMany truncated
    // the graded-student set, so a genuinely-graded student whose row fell past
    // the cap was wrongly reported as ungraded. groupBy yields EVERY distinct
    // graded student for this assessment+subject+section.
    const graded = await this.prisma.grades.groupBy({
      by: ['student_id'],
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        assessment_id: assessmentId,
        subject_id: subjectId,
        class_section_id: classSectionId,
        // Only learners of the caller's schools (a section id is client input).
        students: { tenant_id: tenantId, ...examPersonScopeWhere(scope) },
      },
    });
    // INV-TRUTH-006 / INV-VERIFY-013: groupBy avoids grade-row duplication but
    // still returns one materialised key per student; share its ceiling with
    // the exhaustive roster scan below.
    assertMaterializationWithinLimit(
      0,
      graded.length,
      'exam missing-grade roster',
    );
    let materializedRows = graded.length;
    const gradedStudentIds = new Set(graded.map((g) => g.student_id));

    // FULL enrolled roster via id-cursor pages — a class-section can exceed 100,
    // and the prior take:100 silently dropped the tail from the missing list.
    const missing: Array<{
      student_id: string;
      student_name: string;
      admission_number: string;
    }> = [];
    const seenMissing = new Set<string>();
    let cursor: string | null = null;
    for (;;) {
      const page: Array<{
        id: string;
        student_id: string;
        students: {
          admission_number: string;
          profiles: { full_name: string | null } | null;
        } | null;
      }> = await this.prisma.student_enrollments.findMany({
        where: {
          deleted_at: null,
          tenant_id: tenantId,
          term_id: assessment.term_id,
          status: { in: ENROLLED_STATUSES },
          class_section_id: classSectionId,
          students: { tenant_id: tenantId, ...examPersonScopeWhere(scope) },
        },
        select: {
          id: true,
          student_id: true,
          students: {
            select: {
              admission_number: true,
              profiles: { select: { full_name: true } },
            },
          },
        },
        orderBy: { id: 'asc' },
        take: 500,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      });
      if (!page.length) break;
      const incomingRows = materializedPageWeight(
        page,
        (row) =>
          Number(Boolean(row.students)) +
          Number(Boolean(row.students?.profiles)),
      );
      assertMaterializationWithinLimit(
        materializedRows,
        incomingRows,
        'exam missing-grade roster',
      );
      materializedRows += incomingRows;
      for (const e of page) {
        if (
          !gradedStudentIds.has(e.student_id) &&
          !seenMissing.has(e.student_id)
        ) {
          seenMissing.add(e.student_id);
          missing.push({
            student_id: e.student_id,
            student_name: e.students?.profiles?.full_name || 'Unknown',
            admission_number: e.students?.admission_number || '',
          });
        }
      }
      if (page.length < 500) break;
      cursor = page[page.length - 1].id;
    }
    return missing;
  }
}
