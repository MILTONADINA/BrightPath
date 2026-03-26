/**
 * Auto-Grade Calculation
 * Automatically calculates letter grades and points based on grading scale
 * Matches specification: Auto-grade calculation based on grading scale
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

const DEFAULT_PERCENTAGE_SCALE: GradingScale = {
  system: "percentage",
  scale: [
    { min: 80, max: 100, grade: "A", points: 4.0 },
    { min: 70, max: 79, grade: "B", points: 3.0 },
    { min: 60, max: 69, grade: "C", points: 2.0 },
    { min: 50, max: 59, grade: "D", points: 1.0 },
    { min: 0, max: 49, grade: "F", points: 0.0 },
  ],
};

/**
 * Calculate letter grade and points from percentage score
 */
export function calculateGrade(
  score: number,
  gradingScale: GradingScale = DEFAULT_PERCENTAGE_SCALE
): { grade: string; points: number | null } {
  if (gradingScale.system === "percentage") {
    for (const range of gradingScale.scale) {
      if (score >= range.min && score <= range.max) {
        return {
          grade: range.grade,
          points: range.points ?? null,
        };
      }
    }
  } else if (gradingScale.system === "letter") {
    // For letter system, return as-is if score matches a grade
    for (const range of gradingScale.scale) {
      if (score === range.min || (score >= range.min && score <= range.max)) {
        return {
          grade: range.grade,
          points: range.points ?? null,
        };
      }
    }
  }

  // Fallback
  return {
    grade: "F",
    points: 0.0,
  };
}

/**
 * Get grading scale for a tenant/school
 */
export async function getGradingScale(_tenantId: string): Promise<GradingScale> {
  // In production, fetch from database
  // For now, return default
  return DEFAULT_PERCENTAGE_SCALE;
}

