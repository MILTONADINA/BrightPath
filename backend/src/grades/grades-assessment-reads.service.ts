import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { currentStudentGradeWhere } from './grades-learner-visibility.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import {
  gradeReadScopeWhere,
  type GradeReadCaller,
} from './grades-read-authorization.helper';

/**
 * Batch grade reads for the teacher analytics + grade-entry surfaces
 * (teacherPortalService.getGradesForAssessments / getGradeCountsByAssessment).
 * Every query is scoped to the caller's tenant and excludes soft-deleted rows.
 */
@Injectable()
export class GradesAssessmentReadsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Scores for a set of assessments → [{ score, percentage, assessment_id }].
   *
   * `percentage` is carried because `score` is `marks_obtained`, i.e. RAW MARKS
   * against that grade's own `max_marks` — and `grades.max_marks` is per-row,
   * not a constant. TeacherAnalytics divided `score` by a hardcoded 100 and
   * compared it to 50 for a pass, so a 20-mark quiz scored 18/20 (90%) was
   * reported as 18% and counted as a FAIL. `grades.percentage` is a generated
   * column (`marks_obtained / max_marks * 100`), so it is right by construction
   * for every scale. It is `Decimal(5,2)` → arrives as a STRING, hence Number().
   */
  async gradesByAssessments(
    tenantId: string,
    assessmentIds: string[],
    caller?: GradeReadCaller,
  ): Promise<
    { score: number | null; percentage: number | null; assessment_id: string }[]
  > {
    if (assessmentIds.length === 0) return [];
    const callerWhere = caller
      ? await gradeReadScopeWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    // INV-TRUTH-004: teacher analytics consumes this as the complete score set,
    // so a single capped page cannot be returned as an authoritative total.
    const rows = await exhaustIdCursorPages((page) =>
      this.prisma.grades.findMany({
        // prisma-scan-allow-unbounded: page supplies take:500 + id cursor.
        where: {
          deleted_at: null,
          ...callerWhere,
          assessment_id: { in: assessmentIds },
          ...currentStudentGradeWhere(),
        },
        select: {
          id: true,
          marks_obtained: true,
          percentage: true,
          max_marks: true,
          assessment_id: true,
        },
        ...page,
      }),
    );
    return rows.map((r) => ({
      score: r.marks_obtained == null ? null : Number(r.marks_obtained),
      // Fall back to computing it when the generated column is null (rows
      // written before the default existed); max_marks is a required Int but
      // 0 would divide by zero, so guard it.
      percentage:
        r.percentage != null
          ? Number(r.percentage)
          : r.marks_obtained != null && r.max_marks > 0
            ? (Number(r.marks_obtained) / r.max_marks) * 100
            : null,
      assessment_id: r.assessment_id,
    }));
  }

  /** Count of entered grades per assessment for a (class-section, subject). */
  async gradeCountsByAssessment(
    tenantId: string,
    classSectionId: string,
    subjectId: string,
    caller?: GradeReadCaller,
  ): Promise<Record<string, number>> {
    const callerWhere = caller
      ? await gradeReadScopeWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    const groups = await this.prisma.grades.groupBy({
      by: ['assessment_id'],
      where: {
        deleted_at: null,
        ...callerWhere,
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
