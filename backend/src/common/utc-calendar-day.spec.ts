import { utcCalendarDay } from './utc-calendar-day';

describe('utcCalendarDay', () => {
  it('uses the UTC day at both sides of an African local-midnight boundary', () => {
    expect(utcCalendarDay(new Date('2026-08-21T21:30:00.000Z'))).toBe(
      '2026-08-21',
    );
    expect(utcCalendarDay(new Date('2026-08-22T00:30:00.000Z'))).toBe(
      '2026-08-22',
    );
  });
});
