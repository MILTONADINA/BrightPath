import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { currentStudentGradeWhere } from './grades-learner-visibility.helper';

/**
 * Batch grade reads for the teacher analytics + grade-entry surfaces
 * (teacherPortalService.getGradesForAssessments / getGradeCountsByAssessment).
 * Every query is scoped to the caller's tenant and excludes soft-deleted rows.
 */
@Injectable()
export class GradesAssessmentReadsService {
  constructor(private prisma: PrismaService) {}

  /** Scores for a set of assessments → [{ score, assessment_id }]. */
  async gradesByAssessments(
    tenantId: string,
    assessmentIds: string[],
  ): Promise<{ score: number | null; assessment_id: string }[]> {
    if (assessmentIds.length === 0) return [];
    const rows = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        assessment_id: { in: assessmentIds },
        ...currentStudentGradeWhere(),
      },
      select: { marks_obtained: true, assessment_id: true },
      take: 5000,
    });
    return rows.map((r) => ({
      score: r.marks_obtained == null ? null : Number(r.marks_obtained),
      assessment_id: r.assessment_id,
    }));
  }

  /** Count of entered grades per assessment for a (class-section, subject). */
  async gradeCountsByAssessment(
    tenantId: string,
    classSectionId: string,
    subjectId: string,
  ): Promise<Record<string, number>> {
    const groups = await this.prisma.grades.groupBy({
      by: ['assessment_id'],
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        class_section_id: classSectionId,
        subject_id: subjectId,
        ...currentStudentGradeWhere(),
      },
      _count: { _all: true },
    });
    const counts: Record<string, number> = {};
    for (const g of groups) counts[g.assessment_id] = g._count._all;
    return counts;
  }
}
