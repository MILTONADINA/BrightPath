import {
  countAttendanceEntries,
  projectAttendanceRate,
} from './attendance-projection-counts.helper';

// Row BP-ATTENDANCE-PROJECTION-001 (US-31.3, FR-013, FR-014).
describe('BP-ATTENDANCE-PROJECTION-001 attendance projection denominator', () => {
  it('reports an explicit NO_MARKED_ENTRIES state, never a 100 percent rate, with zero scheduled marks', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([]),
    );

    expect(projection.rateState).toBe('NO_MARKED_ENTRIES');
    expect(projection.denominator).toBe(0);
    expect(projection.numerator).toBe(0);
    expect(projection.attendanceRate).not.toBe(100);
  });

  it('states numerator and denominator beside the rate and the rate basis', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([
        { status: 'present', _count: { status: 18 } },
        { status: 'absent', _count: { status: 2 } },
        { status: 'excused', _count: { status: 0 } },
      ]),
    );

    expect(projection.rateState).toBe('COMPUTED');
    expect(projection.numerator).toBe(18);
    expect(projection.denominator).toBe(20);
    expect(projection.attendanceRate).toBe(90);
    expect(projection.rateBasis).toBe('PRESENT_OVER_COUNTED_MARKS');
  });

  it('never counts UNMARKED (null status) entries as absence or in the denominator', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([
        { status: null, _count: { status: 7 } },
        { status: 'present', _count: { status: 1 } },
      ]),
    );

    expect(projection.denominator).toBe(1);
    expect(projection.absent).toBe(0);
    expect(projection.attendanceRate).toBe(100);
  });
});
