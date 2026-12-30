import {
  buildAttendancePattern,
  buildGradeTrends,
} from './analytics-predictive.util';

describe('predictive util remaining branches', () => {
  it('clamps a non-positive period count to the latest bucket', () => {
    const out = buildGradeTrends(
      [
        { pct: 10, month: '2026-01', subject: 'Math' },
        { pct: 40, month: '2026-02', subject: 'Science' },
      ],
      0,
    );
    expect(out.map((t) => t.period)).toEqual(['2026-02']);
    expect(out[0].subjects[0]).toMatchObject({
      subject: 'Science',
      trend: 'stable',
      average: 40,
    });
  });

  it('ranks frequent absence weekdays and flags a long run at a high rate as irregular', () => {
    const rows = [
      { date: '2026-01-05', status: 'absent' },
      { date: '2026-01-06', status: 'absent' },
      { date: '2026-01-07', status: 'absent' },
      { date: '2026-01-08', status: 'present' },
      { date: '2026-01-12', status: 'absent' },
      { date: '2026-01-13', status: 'absent' },
      ...Array.from({ length: 45 }, (_, i) => ({
        date: `2026-02-${String(i + 1).padStart(2, '0')}`,
        status: 'present',
      })),
    ];
    const pattern = buildAttendancePattern('stu-1', rows);
    expect(pattern.pattern_type).toBe('irregular');
    expect(pattern.consecutive_absences).toBe(3);
    expect(pattern.frequent_absence_days[0]).toBe('Monday');
    expect(pattern.avg_attendance_rate).toBeGreaterThanOrEqual(90);
  });

  it('flags a low rate with a short run as concerning', () => {
    const pattern = buildAttendancePattern('stu-1', [
      { date: '2026-02-02', status: 'absent' },
      { date: '2026-02-03', status: 'present' },
      { date: '2026-02-04', status: 'absent' },
      { date: '2026-02-09', status: 'absent' },
    ]);
    expect(pattern.pattern_type).toBe('concerning');
    expect(pattern.frequent_absence_days).toContain('Monday');
  });
});
