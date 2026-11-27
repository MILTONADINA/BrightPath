import { describe, expect, it } from 'vitest';
import { formatCalendarDate, parseCalendarDate } from './calendar-date';

describe('parseCalendarDate', () => {
  it('reads the calendar parts of a UTC-midnight API value into a local date that keeps the day', () => {
    const parsed = parseCalendarDate('2026-08-15T00:00:00.000Z');
    expect(parsed).not.toBeNull();
    expect([parsed!.getFullYear(), parsed!.getMonth(), parsed!.getDate()]).toEqual([2026, 7, 15]);
  });

  it('returns null for empty and unparseable input and passes valid Date objects through', () => {
    expect(parseCalendarDate(null)).toBeNull();
    expect(parseCalendarDate(undefined)).toBeNull();
    expect(parseCalendarDate('garbage')).toBeNull();
    expect(parseCalendarDate(new Date('invalid'))).toBeNull();
    const d = new Date(2026, 0, 2);
    expect(parseCalendarDate(d)).toBe(d);
  });
});

describe('formatCalendarDate', () => {
  it('formats a bare calendar date with the requested pattern', () => {
    expect(formatCalendarDate('2026-08-15', 'yyyy-MM-dd')).toBe('2026-08-15');
    expect(formatCalendarDate('2026-08-15')).toBe('Aug 15, 2026');
  });

  it('returns null rather than "Invalid Date" so callers can render their own placeholder', () => {
    expect(formatCalendarDate(null)).toBeNull();
    expect(formatCalendarDate('not a date')).toBeNull();
  });
});
