import type { GradeScaleItem } from "@/lib/api/grades";

/**
 * Letter for a percentage, using the SCHOOL'S OWN bands — or null.
 *
 * INV-CONTRACT-006. The server stamps every stored letter with
 * backend/src/grades/grades-scale.helper.ts `calculateLetterGrade(percentage,
 * gradeRanges)`, reading the tenant's `grading_systems.grade_ranges`. Any
 * screen that letters an AGGREGATE (a subject average, a term average) must
 * letter it from the SAME bands, or it contradicts the stored letter on the
 * very marks it is averaging: a tenant on a Distinction/Merit/Pass scale saw
 * "B+" beside rows labelled "MERIT".
 *
 * Three private 12-band ladders ("A", "A-", "B+", "B", "B-", "C+", "C", "C-",
 * "D+", "D", "D-", "E") used to live in the portal — pages/student/gradeUtils.ts,
 * hooks/useStudentStats.ts and components/parent/GradesSummary.helpers.ts —
 * matching no backend definition and no tenant's configured scale. This module
 * is the one implementation those surfaces now share.
 *
 * Semantics mirror the backend helper: highest lower bound first, the lowest
 * band as the floor, inactive bands excluded (a band a school retired must
 * never be awarded). With NO scale — unset, or a read that failed and left the
 * caller with `undefined` — it returns null and the caller shows the
 * percentage alone. Inventing a ladder is what caused the contradiction.
 */
export function letterFromScale(
  percentage: number,
  bands: GradeScaleItem[] | undefined | null
): string | null {
  const active = (bands ?? []).filter(
    (b) => b.is_active !== false && (b.grade ?? "").trim() !== ""
  );
  if (active.length === 0) return null;
  const sorted = [...active].sort(
    (a, b) => Number(b.min_score ?? 0) - Number(a.min_score ?? 0)
  );
  for (const band of sorted) {
    if (percentage >= Number(band.min_score ?? 0)) return band.grade;
  }
  return sorted[sorted.length - 1].grade;
}
