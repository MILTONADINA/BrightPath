import { BadRequestException } from '@nestjs/common';
import { endOfDayExclusive, toValidDate } from './date-query.helper';

describe('toValidDate', () => {
  it('returns undefined for an absent or empty value', () => {
    expect(toValidDate(undefined)).toBeUndefined();
    expect(toValidDate('')).toBeUndefined();
  });

  it('parses a valid ISO date string', () => {
    const d = toValidDate('2026-07-09');
    expect(d).toBeInstanceOf(Date);
    expect(d?.toISOString().slice(0, 10)).toBe('2026-07-09');
  });

  it('throws a 400 with the label on a malformed value', () => {
    expect(() => toValidDate('not-a-date', 'fromDate')).toThrow(
      BadRequestException,
    );
    expect(() => toValidDate('not-a-date', 'fromDate')).toThrow(
      'Invalid fromDate',
    );
  });
});

/**
 * `new Date('2026-08-21')` is UTC midnight, so `lte` that value excluded
 * everything recorded DURING 21 August — every owner report was one day
 * shorter than requested, and a single-day report returned zero.
 */
describe('endOfDayExclusive', () => {
  it('REGRESSION: a bare date extends to the NEXT midnight', () => {
    expect(endOfDayExclusive('2026-08-21')).toEqual(
      new Date('2026-08-22T00:00:00.000Z'),
    );
  });

  it('makes 23:30 on the end date fall inside the window', () => {
    const end = endOfDayExclusive('2026-08-21');
    expect(new Date('2026-08-21T23:30:00.000Z') < end).toBe(true);
    expect(new Date('2026-08-22T00:00:00.000Z') < end).toBe(false);
  });

  it('honours an explicit datetime as given', () => {
    // A caller who sent an instant chose it deliberately.
    expect(endOfDayExclusive('2026-08-21T12:00:00.000Z')).toEqual(
      new Date('2026-08-21T12:00:00.000Z'),
    );
  });

  it('rejects a malformed value with a 400 rather than an Invalid Date', () => {
    expect(() => endOfDayExclusive('garbage')).toThrow(BadRequestException);
  });
});
