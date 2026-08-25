import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import {
  assertAssessmentReadable,
  type AssessmentReadCaller,
} from '../assessments/assessment-read.helper';

/**
 * GradesAssessmentDetailService — enriches a single assessment with the
 * related class/subject/term names plus grade-count and average-score stats.
 * Split out of GradesAssessmentsService to keep that file under the
 * service line budget.
 */
@Injectable()
export class GradesAssessmentDetailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assessments: GradesAssessmentsService,
  ) {}

  /**
   * Returns the assessment row plus class_name/subject_name/term_name and
   * grade_count/average_score. Throws GRADE_ASSESSMENT_NOT_FOUND (via the
   * assessments service) when the id/tenant pair has no match.
   */
  async getAssessmentDetailWithStats(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    if (caller) {
      await assertAssessmentReadable(this.prisma, id, tenantId, caller);
    }
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
        terms: { select: { name: true } },
      },
    });
    if (!assessment) {
      // Reuse the assessments service so the not-found error shape stays
      // identical to every other assessment lookup. This always throws.
      return this.assessments.findAssessmentById(id, tenantId);
    }
    const stats = await this.assessments.getAssessmentStatistics(id, tenantId);
    const { classes, subjects, terms, ...rest } = assessment;
    return {
      ...rest,
      class_name: classes?.name,
      subject_name: subjects?.name,
      term_name: terms?.name,
      grade_count: stats.count,
      average_score: stats.average,
      // Canonical backend aggregate consumed by the assessment-detail UI.
      // Keep this nested shape intact so clients never re-derive pass/fail
      // from a capped score page or a private passing-mark default.
      statistics: stats,
    };
  }
}
