import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  trailingUtcMonthKeys,
  utcMonthKey,
  utcMonthStart,
} from './month-bucket.helper';

/**
 * The defect these lock out only manifests at a UTC offset AHEAD of UTC (at
 * UTC+3 — East Africa, this product's primary market — local midnight on the
 * 1st is 21:00 UTC on the last day of the PREVIOUS month, so every bucket key
 * came out a month early and matched none of the rows Postgres returned; the
 * owner's charts read flat zero with no error).
 *
 * A first version of this file tried to reproduce that by setting
 * `process.env.TZ = 'Africa/Nairobi'` in beforeAll. That does NOT work inside a
 * jest run: Node caches the zone once Date has been used, so the override was
 * silently ignored and the harness-sanity assertion failed in Docker. Behaviour
 * tests therefore use FIXED UTC instants (correct in any zone), and the
 * local-time regression is caught by the static assertion at the bottom, which
 * holds regardless of the runner's timezone.
 */
describe('utcMonthKey', () => {
  it('labels an instant by its UTC calendar month', () => {
    expect(utcMonthKey(new Date('2026-07-26T08:00:00.000Z'), 0)).toBe(
      '2026-07',
    );
  });

  it('does not slip a month just after the start-of-month boundary', () => {
    expect(utcMonthKey(new Date('2026-07-01T00:30:00.000Z'), 0)).toBe(
      '2026-07',
    );
  });

  it('walks backwards across a year boundary', () => {
    const now = new Date('2026-01-15T12:00:00.000Z');
    expect(utcMonthKey(now, 1)).toBe('2025-12');
    expect(utcMonthKey(now, 13)).toBe('2024-12');
  });

  // Naive month arithmetic on the 31st lands on the 1st of the following month
  // (Jul 31 minus one month is "Jun 31" = Jul 1). Anchoring to day 1 avoids it.
  it('handles a 31st -> shorter-month step without overflowing', () => {
    const now = new Date('2026-07-31T23:00:00.000Z');
    expect(utcMonthKey(now, 1)).toBe('2026-06');
    expect(utcMonthKey(now, 5)).toBe('2026-02');
  });
});

describe('utcMonthStart', () => {
  it('is UTC midnight on the 1st', () => {
    expect(
      utcMonthStart(new Date('2026-07-26T08:00:00.000Z'), 5).toISOString(),
    ).toBe('2026-02-01T00:00:00.000Z');
  });
});

describe('trailingUtcMonthKeys', () => {
  it('returns the window oldest-first, ending in the current UTC month', () => {
    expect(
      trailingUtcMonthKeys(new Date('2026-07-26T08:00:00.000Z'), 6),
    ).toEqual([
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
    ]);
  });

  // Keys are matched against `to_char(date_trunc('month', ...), 'YYYY-MM')`
  // rows. A mismatch does not error — every bucket misses and the chart is 0.
  it('produces keys in the exact format the trend SQL emits', () => {
    expect(trailingUtcMonthKeys(new Date(), 6)).toHaveLength(6);
    for (const k of trailingUtcMonthKeys(new Date(), 6)) {
      expect(k).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
    }
  });
});

/**
 * Timezone-independent regression guard.
 *
 * In a UTC runner, no Date has a local month that differs from its UTC month,
 * so no behavioural assertion can distinguish a local-time implementation from
 * a UTC one — the bug is invisible to CI by construction. Asserting on the
 * source is what makes the regression catchable everywhere.
 */
describe('implementation uses UTC accessors only', () => {
  const source = readFileSync(
    join(__dirname, 'month-bucket.helper.ts'),
    'utf8',
  );
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); // strip comments

  it.each([
    ['setHours('],
    ['setMonth('],
    ['getMonth()'],
    ['getFullYear()'],
    ['setDate('],
  ])('does not call the local-time accessor %s', (accessor) => {
    expect(code).not.toContain(accessor);
  });

  it('builds its dates with Date.UTC', () => {
    expect(code).toContain('Date.UTC(');
    expect(code).toContain('getUTCFullYear()');
    expect(code).toContain('getUTCMonth()');
  });
});
