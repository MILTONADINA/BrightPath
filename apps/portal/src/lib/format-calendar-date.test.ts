import { describe, expect, it } from 'vitest';
import { formatCalendarDate } from './format-calendar-date';

describe('formatCalendarDate (@db.Date values)', () => {
  it('renders the recorded calendar day for a bare date, whatever the viewer timezone', () => {
    expect(formatCalendarDate('2025-02-15')).toBe('Feb 15, 2025');
  });

  it('renders Prisma UTC-midnight serialisation as the same calendar day, not the previous one', () => {
    expect(formatCalendarDate('2025-02-15T00:00:00.000Z')).toBe('Feb 15, 2025');
    expect(formatCalendarDate('2025-02-15T00:00:00.000Z', 'yyyy-MM-dd')).toBe('2025-02-15');
  });

  it('returns an em dash for missing or unparseable values instead of "Invalid Date"', () => {
    expect(formatCalendarDate(null)).toBe('—');
    expect(formatCalendarDate(undefined)).toBe('—');
    expect(formatCalendarDate('')).toBe('—');
    expect(formatCalendarDate('not-a-date')).toBe('—');
  });
});
