import { Prisma } from '@prisma/client';

export interface CoursePerformancePoint {
  name: string;
  average: number;
  trend: 'up' | 'down' | 'stable';
}

export interface CoursePerformanceGradeRow {
  subject_id: string | null;
  percentage: Prisma.Decimal | number | null;
  created_at: Date;
  subjects: { name: string | null } | null;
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
 * Group tenant grades by subject into per-course average percentage plus a
 * data-derived trend. Grades MUST be supplied ordered by created_at ascending
 * so the recent/older split reflects real chronology. Subjects with no
 * subject_id are skipped. Output is sorted alphabetically by subject name.
 */
export function computeCoursePerformance(
  grades: CoursePerformanceGradeRow[],
): CoursePerformancePoint[] {
  const bySubject = new Map<string, { name: string; pcts: number[] }>();

  for (const g of grades) {
    if (!g.subject_id) continue;
    const pct = Number(g.percentage ?? 0);
    const existing = bySubject.get(g.subject_id);
    if (existing) {
      existing.pcts.push(pct);
    } else {
      bySubject.set(g.subject_id, {
        name: g.subjects?.name ?? 'Unknown',
        pcts: [pct],
      });
    }
  }

  return Array.from(bySubject.values())
    .map((s) => ({
      name: s.name,
      average: Math.round(avg(s.pcts) * 100) / 100,
      trend: trendFor(s.pcts),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
