import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssessmentPassThreshold } from '../assessments/assessment-pass-threshold.helper';

type AssessmentThresholdInput = Parameters<
  typeof resolveAssessmentPassThreshold
>[2];

/** One grade row as GradesReadsService.getGradeStatistics selects it. */
export interface GradeStatisticsRow {
  marks_obtained: Prisma.Decimal | number;
  assessments?: AssessmentThresholdInput | null;
}

/**
 * Cohort summary for one assessment's grades (extracted from GradesReadsService
 * for the 200-line service cap; behaviour unchanged).
 *
 * assessments-11: the assessment's own passing_marks is the threshold; with none
 * configured no pass rate is reported (never an invented 50%).
 */
export async function summarizeGradeStatistics(
  client: Pick<PrismaService, 'grading_systems'>,
  tenantId: string,
  grades: readonly GradeStatisticsRow[],
) {
  if (grades.length === 0)
    return { count: 0, average: 0, passRate: 0, highest: 0, lowest: 0 };
  const marks = grades.map((g) => Number(g.marks_obtained));
  const total = marks.reduce((acc, m) => acc + m, 0);
  const threshold = await resolveAssessmentPassThreshold(
    client,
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
