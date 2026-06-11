/**
 * KCSE grade-scale helpers (Kenya Certificate of Secondary Education).
 * The 12-point scale: A=12 … E=1. C+ (7) and above qualifies for university;
 * C-/D+ qualifies for college. Pure functions, no IO — keeps the aggregation
 * service within its line budget.
 */

export const KCSE_GRADES = [
  'A',
  'A-',
  'B+',
  'B',
  'B-',
  'C+',
  'C',
  'C-',
  'D+',
  'D',
  'D-',
  'E',
] as const;

export type KcseGrade = (typeof KCSE_GRADES)[number];

const POINTS: Record<KcseGrade, number> = {
  A: 12,
  'A-': 11,
  'B+': 10,
  B: 9,
  'B-': 8,
  'C+': 7,
  C: 6,
  'C-': 5,
  'D+': 4,
  D: 3,
  'D-': 2,
  E: 1,
};

/** Mean points (1-12) -> nearest KCSE letter grade. */
export function pointsToGrade(meanPoints: number): KcseGrade {
  const rounded = Math.round(meanPoints);
  const entry = (Object.entries(POINTS) as [KcseGrade, number][]).find(
    ([, pts]) => pts === Math.min(12, Math.max(1, rounded)),
  );
  return entry ? entry[0] : 'E';
}

export function gradeToPoints(grade: string | null | undefined): number {
  if (!grade) return 0;
  return POINTS[grade as KcseGrade] ?? 0;
}

/** University qualification threshold = C+ (7 points) and above. */
export function isUniversityQualified(points: number): boolean {
  return points >= POINTS['C+'];
}

/** College qualification band = C- (5) up to C (6) points. */
export function isCollegeQualified(points: number): boolean {
  return points >= POINTS['C-'] && points < POINTS['C+'];
}

/** Format an improvement delta as a signed one-decimal string (e.g. "+2.3"). */
export function formatDelta(delta: number): string {
  const rounded = Math.round(delta * 10) / 10;
  return `${rounded >= 0 ? '+' : ''}${rounded.toFixed(1)}`;
}
