// FR-013 (BP-ATTENDANCE-PROJECTION-001): a projection states its exclusions.
// UNMARKED entries are excluded from the denominator and reported as an explicit
// exclusion count with their basis, so a reader can see how many learners were
// not marked. UNMARKED never becomes absence.
import {
  countAttendanceEntries,
  projectAttendanceRate,
} from './attendance-projection-counts.helper';

describe('BP-ATTENDANCE-PROJECTION-001 FR-013 exclusions', () => {
  it('reports UNMARKED entries as exclusions with an explicit basis', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([
        { status: null, _count: { status: 7 } },
        { status: 'present', _count: { status: 18 } },
        { status: 'absent', _count: { status: 2 } },
      ]),
    );

    expect(projection.exclusions).toBe(7);
    expect(projection.exclusionBasis).toBe('UNMARKED');
    expect(projection.numerator).toBe(18);
    expect(projection.denominator).toBe(20);
    expect(projection.absent).toBe(2);
  });

  it('reports zero exclusions when every learner is marked', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([
        { status: 'present', _count: { status: 3 } },
        { status: 'late', _count: { status: 1 } },
      ]),
    );

    expect(projection.exclusions).toBe(0);
    expect(projection.denominator).toBe(4);
  });

  it('keeps exclusions out of the denominator and out of the absence count', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([{ status: null, _count: { status: 5 } }]),
    );

    expect(projection.exclusions).toBe(5);
    expect(projection.denominator).toBe(0);
    expect(projection.absent).toBe(0);
    expect(projection.rateState).toBe('NO_MARKED_ENTRIES');
  });
});
