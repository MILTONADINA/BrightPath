import { sessionVersionValid } from './tertiary-attendance-session-version.helper';

describe('US-85.4 inconsistent session version is rejected before publication', () => {
  it('reports every inconsistency at once so the registrar can fix them together', () => {
    const r = sessionVersionValid(
      {
        offeringId: 'o9',
        periodId: 'p9',
        startsAtIso: 'bad',
        endsAtIso: 'bad',
        timezone: '',
        calendarVersion: '',
        roomId: null,
        staffId: 's',
        timetableVersion: 1,
      },
      {
        offeringId: 'o1',
        periodId: 'p1',
        periodStartIso: '2026-01-01T00:00:00Z',
        periodEndIso: '2026-12-31T00:00:00Z',
        timetableVersion: 2,
        timezone: 'Africa/Lagos',
        calendarVersion: 'c1',
      },
      null,
    );
    expect(r.valid).toBe(false);
    expect(r.violations).toEqual(
      expect.arrayContaining([
        'interval.invalid',
        'time_basis.missing',
        'offering.mismatch',
        'period.mismatch',
        'staff_assignment.missing',
      ]),
    );
  });
});
