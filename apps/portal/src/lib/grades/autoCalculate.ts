/**
 * Auto-Grade Calculation
 *
 * FR-002 / US-90.1 (BP-BLUEPRINT-0579-001): there is NO default grading scale.
 * The Blueprint grade table and "4.0" are non-normative examples and must never
 * act as a default. The former DEFAULT_PERCENTAGE_SCALE (A>=80 ... F, 4.0 points)
 * and its "F / 0.0" fallback are removed: a caller without a configured scale
 * gets `not_configured`, and an input no band covers gets `unmapped`, never an
 * invented letter or point value.
 *
 * The authoritative mapping is the backend grading scale version in force
 * (GET /grades/scale-versions/current/band); this helper is only a preview over
 * a scale the caller already holds.
 */

export interface GradingScale {
  system: "percentage" | "letter" | "points";
  scale: {
    min: number;
    max: number;
    grade: string;
    points?: number;
  }[];
}

export type GradeCalculation =
  | { status: "mapped"; grade: string; points: number | null }
  | { status: "not_configured"; grade: null; points: null }
  | { status: "unmapped"; grade: null; points: null };

const NOT_CONFIGURED: GradeCalculation = { status: "not_configured", grade: null, points: null };
const UNMAPPED: GradeCalculation = { status: "unmapped", grade: null, points: null };

/**
 * Letter grade and points for a score under the caller's configured scale.
 * Without a scale (or with an empty one) the answer is `not_configured`.
 */
export function calculateGrade(
  score: number,
  gradingScale: GradingScale | null | undefined
): GradeCalculation {
  if (!gradingScale || gradingScale.scale.length === 0) return NOT_CONFIGURED;
  if (gradingScale.system === "percentage" || gradingScale.system === "letter") {
    for (const range of gradingScale.scale) {
      if (score >= range.min && score <= range.max) {
        return { status: "mapped", grade: range.grade, points: range.points ?? null };
      }
    }
  }
  return UNMAPPED;
}

/**
 * There is no portal-side scale source: the configured scale lives only in the
 * backend grading scale version. Returns null ("not configured") so no caller
 * can obtain an inferred scale from here.
 */
export async function getGradingScale(_tenantId: string): Promise<GradingScale | null> {
  return null;
}
