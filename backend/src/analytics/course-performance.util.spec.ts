import { computeCoursePerformance } from './course-performance.util';

describe('computeCoursePerformance', () => {
  it('returns [] for no grades', () => {
    expect(computeCoursePerformance([])).toEqual([]);
  });

  it('skips rows without a subject_id', () => {
    const result = computeCoursePerformance([
      {
        subject_id: null,
        percentage: 50,
        created_at: new Date(),
        subjects: null,
      },
    ]);
    expect(result).toEqual([]);
  });

  it('reports a downward trend when the recent half is lower', () => {
    const result = computeCoursePerformance([
      {
        subject_id: 's1',
        percentage: 90,
        created_at: new Date('2026-01-01'),
        subjects: { name: 'Eng' },
      },
      {
        subject_id: 's1',
        percentage: 60,
        created_at: new Date('2026-02-01'),
        subjects: { name: 'Eng' },
      },
    ]);
    expect(result).toEqual([{ name: 'Eng', average: 75, trend: 'down' }]);
  });

  it('reports a stable trend for a single grade or a <1pt delta', () => {
    const single = computeCoursePerformance([
      {
        subject_id: 's1',
        percentage: 80,
        created_at: new Date('2026-01-01'),
        subjects: { name: 'Sci' },
      },
    ]);
    expect(single).toEqual([{ name: 'Sci', average: 80, trend: 'stable' }]);

    const flat = computeCoursePerformance([
      {
        subject_id: 's2',
        percentage: 80,
        created_at: new Date('2026-01-01'),
        subjects: { name: 'Hist' },
      },
      {
        subject_id: 's2',
        percentage: 80.5,
        created_at: new Date('2026-02-01'),
        subjects: { name: 'Hist' },
      },
    ]);
    expect(flat[0].trend).toBe('stable');
  });

  it('falls back to "Unknown" when the subject name is missing and sorts by name', () => {
    const result = computeCoursePerformance([
      {
        subject_id: 's2',
        percentage: 70,
        created_at: new Date(),
        subjects: null,
      },
      {
        subject_id: 's1',
        percentage: 90,
        created_at: new Date(),
        subjects: { name: 'Art' },
      },
    ]);
    expect(result.map((r) => r.name)).toEqual(['Art', 'Unknown']);
  });
});
