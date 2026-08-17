import { PrismaService } from '../prisma/prisma.service';

// Grade range entry from the grading_systems.grade_ranges JSON field.
// Persisted by saveScaleSettings/upsertBand in snake_case (min_score/max_score/grade);
// the camelCase aliases are accepted for legacy/alternate producers.
export interface GradeRange {
  letter?: string;
  grade?: string;
  minScore?: number;
  maxScore?: number;
  min_score?: number;
  max_score?: number;
  /**
   * Tenant-configured points for this band (SaveScaleSettings exposes `points`
   * and the server persists it here). Schools outside the US 4.0 convention —
   * a 5.0 scale, a 9-point scale, percentage points — set this, and GPA must
   * honour it rather than assuming A=4.
   */
  points?: number;
  grade_points?: number;
}

/** The points a tenant awards for a letter, or null when unconfigured. */
export function pointsForLetter(
  ranges: GradeRange[] | null | undefined,
  letter: string,
): number | null {
  if (!ranges?.length) return null;
  const wanted = letter.trim().toUpperCase();
  for (const r of ranges) {
    const label = (r.letter ?? r.grade ?? '').trim().toUpperCase();
    if (label !== wanted) continue;
    const pts = r.points ?? r.grade_points;
    if (typeof pts === 'number' && Number.isFinite(pts)) return pts;
  }
  return null;
}

/** Highest points any configured band awards — the scale's maximum. */
export function maxScalePoints(
  ranges: GradeRange[] | null | undefined,
): number | null {
  if (!ranges?.length) return null;
  let max: number | null = null;
  for (const r of ranges) {
    const pts = r.points ?? r.grade_points;
    if (typeof pts === 'number' && Number.isFinite(pts)) {
      max = max == null || pts > max ? pts : max;
    }
  }
  return max;
}

/** Lower bound of a range, tolerating both camelCase and persisted snake_case. */
function rangeMin(range: GradeRange): number {
  return range.minScore ?? range.min_score ?? 0;
}

/**
 * Map a percentage to a letter grade. Uses the tenant's configured grade_ranges
 * when supplied, otherwise the default A–F ladder. Extracted from
 * GradesCrudService (which keeps thin delegating wrappers) to stay within the
 * 200-line service limit; behaviour is identical to the inlined version.
 */
export function calculateLetterGrade(
  percentage: number,
  gradeRanges?: GradeRange[] | null,
): string {
  if (gradeRanges && Array.isArray(gradeRanges) && gradeRanges.length > 0) {
    const sorted = [...gradeRanges].sort((a, b) => rangeMin(b) - rangeMin(a));
    for (const range of sorted) {
      if (percentage >= rangeMin(range))
        return range.letter ?? range.grade ?? 'N/A';
    }
    const lowest = sorted[sorted.length - 1];
    return lowest?.letter ?? lowest?.grade ?? 'F';
  }
  if (percentage >= 90) return 'A';
  if (percentage >= 80) return 'B';
  if (percentage >= 70) return 'C';
  if (percentage >= 60) return 'D';
  if (percentage >= 50) return 'E';
  return 'F';
}

/** Load the tenant's active default grade ranges (falls back to any active). */
export async function loadGradeRanges(
  prisma: PrismaService,
  tenantId: string,
): Promise<GradeRange[] | null> {
  const gradingSystem = await prisma.grading_systems.findFirst({
    where: { tenant_id: tenantId, is_active: true, is_default: true },
  });
  const system =
    gradingSystem ??
    (await prisma.grading_systems.findFirst({
      where: { tenant_id: tenantId, is_active: true },
    }));
  if (!system?.grade_ranges) return null;
  const ranges = system.grade_ranges as unknown;
  if (Array.isArray(ranges)) return ranges as GradeRange[];
  return null;
}
