import { BadRequestException } from '@nestjs/common';
import { toValidDate } from './date-query.helper';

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
