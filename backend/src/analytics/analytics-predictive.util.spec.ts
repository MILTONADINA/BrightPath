import {
  buildAttendancePattern,
  buildGradeTrends,
  type GradePoint,
} from './analytics-predictive.util';

describe('buildGradeTrends', () => {
  it('returns [] for no points', () => {
    expect(buildGradeTrends([], 6)).toEqual([]);
  });

  it('buckets by month, computes change and subject trend', () => {
    const points: GradePoint[] = [
      { pct: 60, month: '2026-01', subject: 'Math' },
      { pct: 40, month: '2026-01', subject: 'English' },
      { pct: 80, month: '2026-02', subject: 'Math' },
      { pct: 30, month: '2026-02', subject: 'English' },
    ];
    const out = buildGradeTrends(points, 6);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ period: '2026-01', grade_change: 0 });
    // Feb overall avg 55 vs Jan 50 → +5
    expect(out[1].period).toBe('2026-02');
    expect(out[1].grade_change).toBe(5);
    const feb = out[1].subjects;
    expect(feb.find((s) => s.subject === 'Math')?.trend).toBe('up');
    expect(feb.find((s) => s.subject === 'English')?.trend).toBe('down');
  });

  it('marks a within-threshold subject as stable', () => {
    const points: GradePoint[] = [
      { pct: 50, month: '2026-01', subject: 'Math' },
      { pct: 51, month: '2026-02', subject: 'Math' },
    ];
    const out = buildGradeTrends(points, 6);
    expect(out[1].subjects[0].trend).toBe('stable');
  });

  it('keeps only the most recent `periods` buckets', () => {
    const points: GradePoint[] = ['2026-01', '2026-02', '2026-03'].map((m) => ({
      pct: 70,
      month: m,
      subject: 'Math',
    }));
    const out = buildGradeTrends(points, 2);
    expect(out.map((t) => t.period)).toEqual(['2026-02', '2026-03']);
  });
});

describe('buildAttendancePattern', () => {
  it('returns a regular empty pattern for no rows', () => {
    expect(buildAttendancePattern('s1', [])).toEqual({
      student_id: 's1',
      pattern_type: 'regular',
      avg_attendance_rate: 0,
      frequent_absence_days: [],
      consecutive_absences: 0,
    });
  });

  it('classifies a high-attendance student as regular', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, '0')}`,
      status: i === 0 ? 'absent' : 'present',
    }));
    const p = buildAttendancePattern('s1', rows);
    expect(p.pattern_type).toBe('regular');
    expect(p.avg_attendance_rate).toBe(90);
    expect(p.consecutive_absences).toBe(1);
  });

  it('flags concerning attendance with consecutive absences and frequent days', () => {
    // 2026-01-05, 12, 19 are Mondays → 3 Monday absences.
    const rows = [
      { date: '2026-01-05', status: 'absent' },
      { date: '2026-01-06', status: 'absent' },
      { date: '2026-01-07', status: 'absent' },
      { date: '2026-01-12', status: 'absent' },
      { date: '2026-01-19', status: 'absent' },
      { date: '2026-01-20', status: 'present' },
    ];
    const p = buildAttendancePattern('s1', rows);
    expect(p.pattern_type).toBe('concerning');
    // 5 absent records precede the only present record → run of 5.
    expect(p.consecutive_absences).toBe(5);
    expect(p.frequent_absence_days).toContain('Monday');
  });

  it('classifies mid-range attendance as irregular', () => {
    // 8 present, 2 absent (non-consecutive) → 80% → irregular
    const rows = [
      { date: '2026-01-01', status: 'absent' },
      { date: '2026-01-02', status: 'present' },
      { date: '2026-01-03', status: 'present' },
      { date: '2026-01-04', status: 'present' },
      { date: '2026-01-05', status: 'absent' },
      { date: '2026-01-06', status: 'present' },
      { date: '2026-01-07', status: 'present' },
      { date: '2026-01-08', status: 'present' },
      { date: '2026-01-09', status: 'present' },
      { date: '2026-01-10', status: 'present' },
    ];
    const p = buildAttendancePattern('s1', rows);
    expect(p.pattern_type).toBe('irregular');
    expect(p.avg_attendance_rate).toBe(80);
    expect(p.frequent_absence_days).toEqual([]);
  });
});
