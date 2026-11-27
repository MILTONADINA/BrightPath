const GRADE_SCORE = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

export function gradeScoreError(value: string, maximum: number): string | null {
  if (!GRADE_SCORE.test(value.trim())) {
    return 'Enter a non-negative score with at most two decimal places';
  }
  const score = Number(value);
  if (!Number.isFinite(score) || score > maximum) {
    return `Score must not exceed ${maximum}`;
  }
  return null;
}

export function parseGradeScore(value: string, maximum: number): number {
  const error = gradeScoreError(value, maximum);
  if (error) throw new Error(error);
  return Number(value);
}
