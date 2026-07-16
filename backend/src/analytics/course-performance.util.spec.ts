import { computeCoursePerformance } from './course-performance.util';

describe('computeCoursePerformance', () => {
  it('returns [] for no averages', () => {
    expect(computeCoursePerformance([], [])).toEqual([]);
  });

  it('skips average rows without a subject_id', () => {
    const result = computeCoursePerformance(
      [{ subject_id: null, name: null, average: 50 }],
      [],
    );
    expect(result).toEqual([]);
  });

  it('takes the average straight from the DB aggregate (not the trend rows)', () => {
    // Full-set aggregate says 82; the recent-window rows average only 65 — the
    // output average must be the aggregate, proving no sample re-averaging.
    const result = computeCoursePerformance(
      [{ subject_id: 's1', name: 'Math', average: 82 }],
      [
        { subject_id: 's1', percentage: 60 },
        { subject_id: 's1', percentage: 70 },
      ],
    );
    expect(result).toEqual([{ name: 'Math', average: 82, trend: 'up' }]);
  });

  it('reports a downward trend when the recent half is lower', () => {
    const result = computeCoursePerformance(
      [{ subject_id: 's1', name: 'Eng', average: 75 }],
      [
        { subject_id: 's1', percentage: 90 },
        { subject_id: 's1', percentage: 60 },
      ],
    );
    expect(result).toEqual([{ name: 'Eng', average: 75, trend: 'down' }]);
  });

  it('reports a stable trend for a single grade or a <1pt delta', () => {
    const single = computeCoursePerformance(
      [{ subject_id: 's1', name: 'Sci', average: 80 }],
      [{ subject_id: 's1', percentage: 80 }],
    );
    expect(single).toEqual([{ name: 'Sci', average: 80, trend: 'stable' }]);

    const flat = computeCoursePerformance(
      [{ subject_id: 's2', name: 'Hist', average: 80.25 }],
      [
        { subject_id: 's2', percentage: 80 },
        { subject_id: 's2', percentage: 80.5 },
      ],
    );
    expect(flat[0].trend).toBe('stable');
  });

  it('rounds the average to two decimals', () => {
    const result = computeCoursePerformance(
      [{ subject_id: 's1', name: 'Geo', average: 66.666666 }],
      [],
    );
    expect(result).toEqual([{ name: 'Geo', average: 66.67, trend: 'stable' }]);
  });

  it('falls back to "Unknown" when the subject name is missing and sorts by name', () => {
    const result = computeCoursePerformance(
      [
        { subject_id: 's2', name: null, average: 70 },
        { subject_id: 's1', name: 'Art', average: 90 },
      ],
      [],
    );
    expect(result.map((r) => r.name)).toEqual(['Art', 'Unknown']);
  });
});
