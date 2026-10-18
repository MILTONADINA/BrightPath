// INV-CONTRACT-006 — "A rule MUST be implemented once, not per surface".
//
// The backend is authoritative for lettering a percentage:
// backend/src/grades/grades-scale.helper.ts (`loadGradeRanges` +
// `calculateLetterGrade`), consumed by the report-card PDF through
// backend/src/academic/report-cards/report-card-grading.helper.ts. This module
// is that rule's edge mirror. It exists so the edge report card can letter a
// COLLAPSED subject row — a weighted mean across a subject's assessments, which
// no single stored `grades.letter_grade` describes — and it letters it from the
// tenant's own `grading_systems.grade_ranges` rows, i.e. the server's stored
// definition, not a private ladder invented for this surface.
//
// `grading_systems` (tenant_id UUID, is_active BOOLEAN?, is_default BOOLEAN?,
// grade_ranges JSONB?) is verified in backend/prisma/schema.prisma; nothing in
// backend/prisma/applied-ddl.sql alters it.

export interface GradeRange {
  letter?: string | null;
  grade?: string | null;
  minScore?: number | null;
  min_score?: number | null;
  is_active?: boolean | null;
  isActive?: boolean | null;
}

/**
 * ABSENT means ACTIVE — bands persisted before the flag existed must not
 * silently vanish from the ladder — so only an EXPLICIT `false` retires one.
 * Identical convention to grades-scale.helper.ts `isActiveBand`, the portal's
 * `letterFromScale` and the Flutter `grade_scale.dart`, so all surfaces letter
 * the same mark the same way.
 */
function isActiveBand(range: GradeRange): boolean {
  return (range.is_active ?? range.isActive) !== false;
}

function rangeMin(range: GradeRange): number {
  const min = range.minScore ?? range.min_score;
  return typeof min === "number" && Number.isFinite(min) ? min : 0;
}

function bandLetter(range: GradeRange | undefined): string | undefined {
  const letter = range?.letter ?? range?.grade;
  return typeof letter === "string" && letter.trim() !== ""
    ? letter
    : undefined;
}

/** Rows the tenant configured, or null when nothing usable came back. */
export function parseGradeRanges(value: unknown): GradeRange[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((entry): entry is GradeRange =>
    !!entry && typeof entry === "object"
  );
}

/**
 * Map a percentage to a letter using the tenant's configured bands, falling
 * back to the backend's default A–F ladder when every band is retired or none
 * is configured. Line-for-line the semantics of
 * `calculateLetterGrade(percentage, gradeRanges)` in grades-scale.helper.ts.
 */
export function letterForPercentage(
  percentage: number,
  gradeRanges?: GradeRange[] | null,
): string {
  const active = Array.isArray(gradeRanges)
    ? gradeRanges.filter(isActiveBand)
    : [];
  if (active.length > 0) {
    const sorted = [...active].sort((a, b) => rangeMin(b) - rangeMin(a));
    for (const range of sorted) {
      if (percentage >= rangeMin(range)) return bandLetter(range) ?? "N/A";
    }
    // Floor is the lowest ACTIVE band: a retired bottom band must not become
    // the catch-all letter for everything below the configured minima either.
    return bandLetter(sorted[sorted.length - 1]) ?? "F";
  }
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  if (percentage >= 70) return "C";
  if (percentage >= 60) return "D";
  if (percentage >= 50) return "E";
  return "F";
}
