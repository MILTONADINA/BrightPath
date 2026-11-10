import {
  countAttendanceEntries,
  projectAttendanceRate,
} from './attendance-projection-counts.helper';

// Row FR-014 (BP-ATTENDANCE-PROJECTION-001): zero denominators return an explicit
// state, never a division or a 100 percent rate, and UNMARKED entries are not
// counted as marks or as absence.
describe('FR-014 attendance denominator state', () => {
  it('returns NO_MARKED_ENTRIES and a zero denominator when there are no scheduled marks', () => {
    const projection = projectAttendanceRate(countAttendanceEntries([]));
    expect(projection.rateState).toBe('NO_MARKED_ENTRIES');
    expect(projection.denominator).toBe(0);
    expect(projection.numerator).toBe(0);
    expect(Number.isFinite(projection.attendanceRate)).toBe(true);
    expect(projection.attendanceRate).not.toBe(100);
  });

  it('treats an UNMARKED-only register as having no marked entries, not as absence', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([{ status: null, _count: { status: 12 } }]),
    );
    expect(projection.rateState).toBe('NO_MARKED_ENTRIES');
    expect(projection.denominator).toBe(0);
    expect(projection.absent).toBe(0);
  });

  it('computes a rate only from counted marks, excluding UNMARKED entries', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([
        { status: 'present', _count: { status: 3 } },
        { status: 'absent', _count: { status: 1 } },
        { status: null, _count: { status: 5 } },
      ]),
    );
    expect(projection.rateState).toBe('COMPUTED');
    expect(projection.numerator).toBe(3);
    expect(projection.denominator).toBe(4);
    expect(projection.attendanceRate).toBe(75);
  });
});
