import { describe, expect, it } from 'vitest';
import {
  calendarDayToLocalDate,
  localDateToCalendarDay,
  tenantTodayAsLocalDate,
} from '@/lib/date/calendar-day-value';

describe('calendar-day-value', () => {
  it('seeds a date picker from the tenant day, not the viewer day', () => {
    const instant = new Date('2026-08-21T21:30:00.000Z');
    const pickerDate = tenantTodayAsLocalDate('Africa/Nairobi', instant);
    expect(localDateToCalendarDay(pickerDate)).toBe('2026-08-22');
  });

  it('round-trips leap days without UTC conversion', () => {
    expect(localDateToCalendarDay(calendarDayToLocalDate('2028-02-29'))).toBe(
      '2028-02-29',
    );
  });

  it('rejects values that are not calendar days', () => {
    expect(() => calendarDayToLocalDate('2026-08-22T00:00:00Z')).toThrow(
      'Not a YYYY-MM-DD calendar day',
    );
  });
});
