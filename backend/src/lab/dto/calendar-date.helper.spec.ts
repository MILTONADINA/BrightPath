import { toCalendarDayIso } from './calendar-date.helper';

describe('toCalendarDayIso (F0914)', () => {
  it('normalises a date-only value to UTC midnight ISO-8601', () => {
    expect(toCalendarDayIso('2026-08-15')).toBe('2026-08-15T00:00:00.000Z');
  });

  it('trims surrounding whitespace before normalising', () => {
    expect(toCalendarDayIso('  2026-08-15  ')).toBe('2026-08-15T00:00:00.000Z');
  });

  it('reduces a zoned instant to its UTC calendar day', () => {
    // 23:00 in UTC+3 is 20:00Z on the SAME day...
    expect(toCalendarDayIso('2026-08-15T23:00:00+03:00')).toBe(
      '2026-08-15T00:00:00.000Z',
    );
    // ...while 01:00 in UTC+3 is the PREVIOUS UTC day.
    expect(toCalendarDayIso('2026-08-15T01:00:00+03:00')).toBe(
      '2026-08-14T00:00:00.000Z',
    );
  });

  it('reads an unzoned instant as UTC (server timezone cannot shift the day)', () => {
    expect(toCalendarDayIso('2026-08-15T23:00:00')).toBe(
      '2026-08-15T00:00:00.000Z',
    );
  });

  it('keeps an already-normalised value stable (idempotent)', () => {
    const once = toCalendarDayIso('2026-08-15');
    expect(toCalendarDayIso(once)).toBe('2026-08-15T00:00:00.000Z');
  });

  it('accepts an ISO instant with fractional seconds', () => {
    expect(toCalendarDayIso('2026-08-15T10:30:15.123Z')).toBe(
      '2026-08-15T00:00:00.000Z',
    );
  });

  it('accepts an ISO instant without seconds', () => {
    expect(toCalendarDayIso('2026-08-15T10:30Z')).toBe(
      '2026-08-15T00:00:00.000Z',
    );
  });

  // ---- pass-through: the transform must never widen validation ----
  it('leaves a non-ISO string untouched so @IsDateString still rejects it', () => {
    expect(toCalendarDayIso('15/08/2026')).toBe('15/08/2026');
    expect(toCalendarDayIso('tomorrow')).toBe('tomorrow');
    expect(toCalendarDayIso('')).toBe('');
  });

  it('leaves an impossible calendar day untouched instead of rolling it over', () => {
    // new Date('2026-02-31') silently becomes 2026-03-03 — never store that.
    expect(toCalendarDayIso('2026-02-31')).toBe('2026-02-31');
  });

  it('leaves a date-only value with an impossible month/day untouched', () => {
    // These match YYYY-MM-DD but parse to Invalid Date, so they must NOT be
    // normalised into something Prisma would happily store.
    expect(toCalendarDayIso('2026-13-01')).toBe('2026-13-01');
    expect(toCalendarDayIso('2026-00-10')).toBe('2026-00-10');
  });

  it('leaves an out-of-range month untouched', () => {
    expect(toCalendarDayIso('2026-13-01T00:00:00Z')).toBe(
      '2026-13-01T00:00:00Z',
    );
  });

  it('passes non-string values straight through (keeps @IsOptional working)', () => {
    expect(toCalendarDayIso(undefined)).toBeUndefined();
    expect(toCalendarDayIso(null)).toBeNull();
    expect(toCalendarDayIso(42)).toBe(42);
  });
});
