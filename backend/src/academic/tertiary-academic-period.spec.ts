import {
  AcademicPeriodVersionInput,
  appendAcademicPeriodVersion,
  AcademicPeriodVersion,
  periodVersionEffectiveOn,
  publishCalendarDate,
  validateAcademicPeriodVersion,
} from './tertiary-registration.helper';

/*
 * FR-002 / US-88.2 (BP-BLUEPRINT-0504-001, BP-BLUEPRINT-0504-AC-001).
 * Academic periods are an effective-dated model selected explicitly; history keeps
 * its model, invalid ordering is refused, labels never imply dates, and publishing
 * a calendar date publishes no results.
 */
const semester: AcademicPeriodVersionInput = {
  periodId: 'period-2026-s1',
  model: 'semester',
  timezone: 'Africa/Lagos',
  startDate: '2027-01-11',
  endDate: '2027-05-14',
  registrationStart: '2026-11-01',
  registrationEnd: '2026-12-15',
  addDropEnd: '2027-01-25',
  midBreakStart: '2027-03-01',
  midBreakEnd: '2027-03-07',
  examStart: '2027-05-17',
  examEnd: '2027-05-28',
  resultPublicationDate: '2027-06-10',
  effectiveFrom: '2026-10-01',
};

const blocks: AcademicPeriodVersionInput = {
  ...semester,
  periodId: 'period-2027-b1',
  model: 'block',
  startDate: '2027-06-01',
  endDate: '2027-06-30',
  registrationStart: '2027-04-01',
  registrationEnd: '2027-05-01',
  addDropEnd: '2027-06-05',
  midBreakStart: undefined,
  midBreakEnd: undefined,
  examStart: '2027-07-01',
  examEnd: '2027-07-03',
  resultPublicationDate: '2027-07-10',
  effectiveFrom: '2027-03-01',
};

describe('FR-002 / US-88.2 academic period versions (BP-BLUEPRINT-0504-001)', () => {
  it('a valid semester version is accepted with its explicit model and school timezone', () => {
    const result = validateAcademicPeriodVersion(semester, 1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.version.model).toBe('semester');
      expect(result.version.timezone).toBe('Africa/Lagos');
    }
  });

  it('refuses a version with no selected model (taxonomy selects nothing)', () => {
    expect(
      validateAcademicPeriodVersion({ ...semester, model: undefined }, 1),
    ).toEqual({ ok: false, reason: 'model_not_selected' });
  });

  it('refuses an invalid timezone', () => {
    expect(
      validateAcademicPeriodVersion({ ...semester, timezone: 'Not/AZone' }, 1),
    ).toEqual({ ok: false, reason: 'timezone_invalid' });
  });

  it('refuses a label-only period: no dates are inferred from semester labels', () => {
    expect(
      validateAcademicPeriodVersion(
        { ...semester, startDate: undefined, endDate: undefined },
        1,
      ),
    ).toEqual({ ok: false, reason: 'date_missing' });
  });

  it('refuses invalid ordering: registration end after term start', () => {
    expect(
      validateAcademicPeriodVersion(
        { ...semester, registrationEnd: '2027-02-01' },
        1,
      ),
    ).toEqual({ ok: false, reason: 'interval_order_invalid' });
  });

  it('refuses a mid-period break outside the term', () => {
    expect(
      validateAcademicPeriodVersion(
        { ...semester, midBreakEnd: '2027-06-01' },
        1,
      ),
    ).toEqual({ ok: false, reason: 'break_outside_term' });
  });

  it('switching semesters to blocks keeps the past version and the new one takes effect later', () => {
    const first = appendAcademicPeriodVersion([], semester);
    expect(first.ok).toBe(true);
    const second = appendAcademicPeriodVersion(first.history, blocks);
    expect(second.ok).toBe(true);
    expect(second.history).toHaveLength(2);
    expect(second.history[0].model).toBe('semester');
    expect(second.history[1].model).toBe('block');
    const pastDate = periodVersionEffectiveOn(second.history, '2027-02-01');
    const futureDate = periodVersionEffectiveOn(second.history, '2027-04-01');
    expect(pastDate?.model).toBe('semester');
    expect(futureDate?.model).toBe('block');
  });

  it('a new version never overwrites or removes a prior version', () => {
    const first = appendAcademicPeriodVersion([], semester);
    const retry = appendAcademicPeriodVersion(first.history, semester);
    expect(retry.ok).toBe(false);
    expect(retry.history).toEqual(first.history);
    const history: AcademicPeriodVersion[] = retry.history;
    expect(history[0].version).toBe(1);
  });

  it('publishing a calendar date publishes no results', () => {
    expect(publishCalendarDate()).toEqual({
      calendarPublished: true,
      resultsPublished: false,
    });
  });
});
