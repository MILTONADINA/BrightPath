import {
  assembleAttendanceSummary,
  emptyAttendanceSummary,
  shiftDate,
} from './attendance-summary.util';

describe('attendance-summary.util', () => {
  it('shiftDate steps back whole calendar days', () => {
    expect(shiftDate('2026-03-02', 1)).toBe('2026-03-01');
    expect(shiftDate('2026-03-01', 1)).toBe('2026-02-28');
    expect(shiftDate('2026-03-08', 6)).toBe('2026-03-02');
  });

  it('emptyAttendanceSummary is all-zero with no trend', () => {
    expect(emptyAttendanceSummary()).toEqual({
      totalStudents: 0,
      overallAttendanceRate: 0,
      attendanceRateDelta: 0,
      absentToday: 0,
      lateArrivals: 0,
      lateArrivalsDelta: 0,
      chronicAbsence: 0,
      weeklyTrend: [],
    });
  });

  it('aggregates real rows into the card + trend shape', () => {
    // today = Wed 2026-03-04; weekStart = 2026-02-26
    const today = '2026-03-04';
    const yesterday = '2026-03-03';
    const weekStart = '2026-02-26';

    const daily = [
      // current 7-day window
      { day: '2026-03-04', status: 'present', count: 80 },
      { day: '2026-03-04', status: 'absent', count: 15 },
      { day: '2026-03-04', status: 'late', count: 5 },
      { day: '2026-03-03', status: 'present', count: 90 },
      { day: '2026-03-03', status: 'late', count: 8 },
      { day: '2026-03-03', status: 'absent', count: 2 },
      // prior 7-day window (2026-02-19 .. 2026-02-25)
      { day: '2026-02-20', status: 'present', count: 50 },
      { day: '2026-02-20', status: 'absent', count: 50 },
    ];

    const studentRates = [
      { total: 10, present: 9 }, // 90% ok
      { total: 10, present: 7 }, // 70% chronic
      { total: 4, present: 2 }, // 50% chronic
      { total: 0, present: 0 }, // ignored
    ];

    const result = assembleAttendanceSummary({
      totalStudents: 200,
      daily,
      studentRates,
      today,
      yesterday,
      weekStart,
    });

    // present 170 / total 200 in current window = 85.0
    expect(result.overallAttendanceRate).toBe(85);
    // prior window 50/100 = 50 -> delta 85 - 50 = 35
    expect(result.attendanceRateDelta).toBe(35);
    expect(result.absentToday).toBe(15);
    expect(result.lateArrivals).toBe(5);
    // late today 5 - yesterday 8 = -3
    expect(result.lateArrivalsDelta).toBe(-3);
    expect(result.chronicAbsence).toBe(2);
    expect(result.totalStudents).toBe(200);

    // trend oldest -> newest, only days with records
    expect(result.weeklyTrend).toEqual([
      { day: 'Tue', value: 90 }, // 2026-03-03: 90/100
      { day: 'Wed', value: 80 }, // 2026-03-04: 80/100
    ]);
  });

  it('returns zero rate and zero delta when there is no data', () => {
    const result = assembleAttendanceSummary({
      totalStudents: 0,
      daily: [],
      studentRates: [],
      today: '2026-03-04',
      yesterday: '2026-03-03',
      weekStart: '2026-02-26',
    });
    expect(result.overallAttendanceRate).toBe(0);
    expect(result.attendanceRateDelta).toBe(0);
    expect(result.weeklyTrend).toEqual([]);
    expect(result.chronicAbsence).toBe(0);
  });
});
