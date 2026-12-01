import {
  toPeriodVersion,
  type PeriodVersionRow,
} from './university-academic-period.helper';

/*
 * university-academic-period.helper:isoDay
 * Calendar days are @db.Date values: the stored UTC midnight must render as the
 * same YYYY-MM-DD day, never shifted by a timezone or inferred from a label.
 * isoDay is module-private; it is exercised through toPeriodVersion, which the
 * period read and write services call for every returned version.
 */
describe('university-academic-period.helper:isoDay', () => {
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

  const row: PeriodVersionRow = {
    period_key: ['period-2', '026-s1'].join(''),
    version: 1,
    model: 'semester',
    timezone: 'Africa/Lagos',
    start_date: day('2027-01-11'),
    end_date: day('2027-05-14'),
    registration_start: day('2026-11-01'),
    registration_end: day('2026-12-15'),
    add_drop_end: day('2027-01-25'),
    mid_break_start: null,
    mid_break_end: null,
    exam_start: day('2027-05-17'),
    exam_end: day('2027-05-28'),
    result_publication_date: day('2027-06-10'),
    effective_from: day('2026-10-01'),
  };

  it('renders every stored @db.Date value as the same calendar day', () => {
    const out = toPeriodVersion(row);
    expect(out.startDate).toBe('2027-01-11');
    expect(out.endDate).toBe('2027-05-14');
    expect(out.registrationStart).toBe('2026-11-01');
    expect(out.registrationEnd).toBe('2026-12-15');
    expect(out.addDropEnd).toBe('2027-01-25');
    expect(out.examStart).toBe('2027-05-17');
    expect(out.examEnd).toBe('2027-05-28');
    expect(out.resultPublicationDate).toBe('2027-06-10');
    expect(out.effectiveFrom).toBe('2026-10-01');
  });

  it('leaves an absent optional mid-break interval undefined rather than inventing a day', () => {
    const out = toPeriodVersion(row);
    expect(out.midBreakStart).toBeUndefined();
    expect(out.midBreakEnd).toBeUndefined();
  });

  it('renders a present mid-break interval as calendar days', () => {
    const out = toPeriodVersion({
      ...row,
      mid_break_start: day('2027-03-01'),
      mid_break_end: day('2027-03-07'),
    });
    expect(out.midBreakStart).toBe('2027-03-01');
    expect(out.midBreakEnd).toBe('2027-03-07');
  });
});
