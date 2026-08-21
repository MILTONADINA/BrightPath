import { describe, it, expect } from 'vitest';
import {
  filterComparisons,
  FILTERED_LIMIT,
  UNFILTERED_LIMIT,
} from '@/components/analytics/class-comparison-filter';
import type { ClassComparison } from '@/types/analytics';

const row = (id: string, score: number): ClassComparison => ({
  classId: id,
  className: `Class ${id}`,
  studentCount: 30,
  averageScore: score,
  passRate: 80,
  totalGrades: 100,
});

const rows = Array.from({ length: 12 }, (_, i) => row(`sec-${i}`, 90 - i));

describe('filterComparisons', () => {
  it('shows the top 5 when nothing is selected', () => {
    const shown = filterComparisons(rows, []);
    expect(shown).toHaveLength(UNFILTERED_LIMIT);
    expect(shown[0].classId).toBe('sec-0');
  });

  // The old predicate tested membership in the UNFILTERED option list and
  // compared against `cls.class` — a field the endpoint does not emit — so a
  // selection emptied the card instead of narrowing it, while the badge still
  // read "N selected" and the button still said "Apply Filters".
  it('REGRESSION: narrows to the selection instead of emptying the card', () => {
    const shown = filterComparisons(rows, ['sec-3', 'sec-7']);
    expect(shown.map((r) => r.classId)).toEqual(['sec-3', 'sec-7']);
  });

  it('matches on classId, the identifier the checkboxes actually store', () => {
    // Selecting by NAME must not work — that was the shape of the old bug.
    expect(filterComparisons(rows, ['Class sec-3'])).toEqual([]);
  });

  it('caps a selection at ten rows', () => {
    const shown = filterComparisons(rows, rows.map((r) => r.classId));
    expect(shown).toHaveLength(FILTERED_LIMIT);
  });

  it('returns nothing for an absent list rather than throwing', () => {
    expect(filterComparisons(undefined, [])).toEqual([]);
    expect(filterComparisons(null, ['sec-1'])).toEqual([]);
  });

  it('preserves the server ordering', () => {
    const shown = filterComparisons(rows, ['sec-9', 'sec-1']);
    expect(shown.map((r) => r.classId)).toEqual(['sec-1', 'sec-9']);
  });
});
