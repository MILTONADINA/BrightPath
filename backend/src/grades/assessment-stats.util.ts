export interface AssessmentStats {
  count: number;
  average: number;
  highest: number;
  lowest: number;
  passRate: number;
}

/**
 * Pure aggregation for an assessment's grade distribution. Extracted from
 * GradesAssessmentsService to keep that file under the service line budget.
 */
export function computeAssessmentStats(
  marks: number[],
  maxMarks: number,
): AssessmentStats {
  if (marks.length === 0)
    return { count: 0, average: 0, highest: 0, lowest: 0, passRate: 0 };
  const average = marks.reduce((a, b) => a + b, 0) / marks.length;
  const passMark = (maxMarks || 100) * 0.5;
  const passRate =
    (marks.filter((m) => m >= passMark).length / marks.length) * 100;
  return {
    count: marks.length,
    average: Number(average.toFixed(2)),
    highest: Math.max(...marks),
    lowest: Math.min(...marks),
    passRate: Number(passRate.toFixed(2)),
  };
}
