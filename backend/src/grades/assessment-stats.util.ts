import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { currentStudentGradeWhere } from './grades-learner-visibility.helper';
import { resolveAssessmentPassThreshold } from '../assessments/assessment-pass-threshold.helper';

export interface AssessmentStats {
  count: number;
  average: number;
  highest: number;
  lowest: number;
  /** null when the assessment has no passing_marks (assessments-11). */
  passRate: number | null;
  passThreshold?: number | null;
  passThresholdConfigured?: boolean;
}

/** The numeric aggregate shape returned by prisma.grades.aggregate. */
export interface AssessmentMarksAggregate {
  _avg: { marks_obtained: unknown };
  _max: { marks_obtained: unknown };
  _min: { marks_obtained: unknown };
}

/**
 * Build an assessment's grade-distribution stats from a DB-side aggregate
 * computed over the ENTIRE cohort. Rounding mirrors the historical row-based
 * computation exactly: average/passRate to 2dp, highest/lowest raw (the column
 * is already Decimal(6,2)).
 */
export function assessmentStatsFromAggregate(
  agg: AssessmentMarksAggregate,
  count: number,
  passCount: number,
  passThreshold: number,
): AssessmentStats {
  if (count === 0)
    return {
      count: 0,
      average: 0,
      highest: 0,
      lowest: 0,
      passRate: 0,
      passThreshold,
      passThresholdConfigured: true,
    };
  const average = Number(agg._avg.marks_obtained ?? 0) || 0;
  const highest = Number(agg._max.marks_obtained ?? 0) || 0;
  const lowest = Number(agg._min.marks_obtained ?? 0) || 0;
  const passRate = (passCount / count) * 100;
  return {
    count,
    average: Number(average.toFixed(2)),
    highest,
    lowest,
    passRate: Number(passRate.toFixed(2)),
    passThreshold,
    passThresholdConfigured: true,
  };
}

/**
 * Compute an assessment's statistics DB-side over the FULL grade set — no row
 * cap. The former implementation sampled `findMany({ take: 500 })` then reduced
 * in JS, which biased count/average/highest/lowest/passRate into a truncated
 * undercount for any cohort larger than 500. count/average/highest/lowest come
 * from a single aggregate; passRate from a full-set COUNT with the pass
 * predicate (marks_obtained >= the assessment's passing_marks) applied in the DB.
 */
export async function aggregateAssessmentStatistics(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  loadAssessment: (id: string) => Promise<{
    max_marks: Prisma.Decimal | number | string | null | undefined;
    passing_marks?: Prisma.Decimal | number | string | null;
    organization_id?: string | null;
  }>,
): Promise<AssessmentStats> {
  const where: Prisma.gradesWhereInput = {
    deleted_at: null,
    assessment_id: assessmentId,
    tenant_id: tenantId,
    assessments: { deleted_at: null },
    ...currentStudentGradeWhere(),
  };
  const agg = await prisma.grades.aggregate({
    where,
    _count: true,
    _avg: { marks_obtained: true },
    _max: { marks_obtained: true },
    _min: { marks_obtained: true },
  });
  const count = Number(agg._count) || 0;
  // An empty cohort makes no pass/fail claim, so it needs no threshold lookup.
  if (count === 0)
    return { count: 0, average: 0, highest: 0, lowest: 0, passRate: 0 };
  const assessment = await loadAssessment(assessmentId);
  const threshold = await resolveAssessmentPassThreshold(
    prisma,
    tenantId,
    assessment,
  );
  if (!threshold.configured) {
    // assessments-11: neither passing_marks nor a school pass mark means no pass/fail statistic, never 50%.
    return {
      ...assessmentStatsFromAggregate(agg, count, 0, 0),
      passRate: null,
      passThreshold: null,
      passThresholdConfigured: false,
    };
  }
  const passCount = await prisma.grades.count({
    where: { ...where, marks_obtained: { gte: threshold.marks } },
  });
  return assessmentStatsFromAggregate(agg, count, passCount, threshold.marks);
}
