import { Prisma } from '@prisma/client';

export interface CoursePerformancePoint {
  name: string;
  average: number;
  trend: 'up' | 'down' | 'stable';
}

/**
 * One row per subject from the FULL-set DB aggregate (grades grouped by
 * subject_id). `average` is AVG(COALESCE(percentage, 0)) over every matching
 * grade — never a capped page — and may arrive as a Decimal/string/number.
 */
export interface CoursePerformanceAverageRow {
  subject_id: string | null;
  name: string | null;
  average: Prisma.Decimal | number | string | null;
}

/**
 * A single grade row from the bounded MOST-RECENT window, used only to derive
 * the trend arrow. Callers must supply rows ordered by created_at ascending so
 * the recent/older split is chronological.
 */
export interface CoursePerformanceTrendRow {
  subject_id: string | null;
  percentage: Prisma.Decimal | number | null;
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((a, b) => a + b, 0);
  return sum / values.length;
}

/**
 * Derive a period-over-period trend by comparing the average of a subject's
 * more-recent half of grades against its older half. A >=1 percentage-point
 * delta flips the arrow; anything smaller is reported as flat ("stable").
 */
function trendFor(percentages: number[]): 'up' | 'down' | 'stable' {
  if (percentages.length < 2) return 'stable';
  const mid = Math.floor(percentages.length / 2);
  const older = avg(percentages.slice(0, mid));
  const recent = avg(percentages.slice(mid));
  const delta = recent - older;
  if (delta >= 1) return 'up';
  if (delta <= -1) return 'down';
  return 'stable';
}

/**
 * Assemble the Course Performance card rows ({ name, average, trend }). The
 * per-subject `average` is taken straight from the full-set DB aggregate
 * (`averages`) — NOT re-derived from the sample — so large tenants are not
 * biased by a capped page. The `trend` arrow is derived from `trendRows`, a
 * bounded most-recent window supplied in created_at-ascending order. Subjects
 * with no subject_id are skipped. Output is sorted alphabetically by name.
 */
export function computeCoursePerformance(
  averages: CoursePerformanceAverageRow[],
  trendRows: CoursePerformanceTrendRow[],
): CoursePerformancePoint[] {
  const trendBySubject = new Map<string, number[]>();
  for (const r of trendRows) {
    if (!r.subject_id) continue;
    const pct = Number(r.percentage ?? 0);
    const existing = trendBySubject.get(r.subject_id);
    if (existing) existing.push(pct);
    else trendBySubject.set(r.subject_id, [pct]);
  }

  return averages
    .filter((a) => a.subject_id)
    .map((a) => ({
      name: a.name ?? 'Unknown',
      average: Math.round((Number(a.average ?? 0) || 0) * 100) / 100,
      trend: trendFor(trendBySubject.get(a.subject_id as string) ?? []),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
