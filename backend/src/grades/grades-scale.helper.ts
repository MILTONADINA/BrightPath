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
  /**
   * Whether the school still awards this band. Persisted by
   * GradesGradingScaleService.upsertBand (`is_active: input.is_active ?? true`)
   * into the very grade_ranges array this module reads back, so it was always
   * present in the data — it just was not modelled here, which is why
   * calculateLetterGrade kept stamping retired bands onto real grades.
   * `isActive` is the camelCase alias, matching the other fields above.
   */
  is_active?: boolean;
  isActive?: boolean;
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
 * A band a school still awards. ABSENT means ACTIVE — bands persisted before
 * the flag existed must not silently vanish from the ladder — so only an
 * EXPLICIT `false` retires one. Identical convention to
 * GradesGradingScaleService.getEffectiveScale (`is_active === false ? false :
 * true`), apps/portal/src/pages/student/gradeUtils.ts letterFromScale
 * (`b.is_active !== false`) and the Flutter model
 * (apps/flutter/.../grade_scale.dart `bands.where((b) => b.isActive)`), so all
 * four surfaces letter the same mark the same way.
 */
function isActiveBand(range: GradeRange): boolean {
  return (range.is_active ?? range.isActive) !== false;
}

/**
 * Map a percentage to a letter grade. Uses the tenant's configured grade_ranges
 * when supplied, otherwise the default A–F ladder. Extracted from
 * GradesCrudService (which keeps thin delegating wrappers) to stay within the
 * 200-line service limit.
 *
 * RETIRED bands are excluded first. This function previously read every band in
 * the array regardless of is_active, so a school that deactivated (rather than
 * deleted) a band still had it awarded — and, because the grade write path runs
 * through here (grades-create-letter.helper/grades-update-data.helper), the
 * switched-off letter was PERSISTED into grades.letter_grade, contradicting the
 * ladder the Flutter app and portal were showing for the same marks.
 */
export function calculateLetterGrade(
  percentage: number,
  gradeRanges?: GradeRange[] | null,
): string {
  const active =
    gradeRanges && Array.isArray(gradeRanges)
      ? gradeRanges.filter(isActiveBand)
      : [];
  if (active.length > 0) {
    const sorted = [...active].sort((a, b) => rangeMin(b) - rangeMin(a));
    for (const range of sorted) {
      if (percentage >= rangeMin(range))
        return range.letter ?? range.grade ?? 'N/A';
    }
    // Floor is the lowest ACTIVE band: a retired bottom band must not become
    // the catch-all letter for everything below the configured minima either.
    const lowest = sorted[sorted.length - 1];
    return lowest?.letter ?? lowest?.grade ?? 'F';
  }
  // Every band retired (or none configured) -> the default ladder. Returning a
  // switched-off letter would be worse than falling back to a generic one.
  if (percentage >= 90) return 'A';
  if (percentage >= 80) return 'B';
  if (percentage >= 70) return 'C';
  if (percentage >= 60) return 'D';
  if (percentage >= 50) return 'E';
  return 'F';
}

/**
 * Load the tenant's active default grade ranges (falls back to any active).
 * Takes only the delegate it reads, so a transaction client can call it too.
 */
export async function loadGradeRanges(
  prisma: Pick<PrismaService, 'grading_systems'>,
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
