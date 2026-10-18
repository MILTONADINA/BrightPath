import { describe, it, expect } from 'vitest';
import { isValidRate, planRateEdits } from '@/pages/platform/currency-rate-edits';

/**
 * The Currency & Localization screen used to seed nine hand-typed exchange
 * rates into component state and let "Save Changes" persist them to
 * platform_settings — a second FX table diverging from `currency_rates`, which
 * is what PlatformRevenueFxService actually converts every tenant's revenue
 * with. This decides what may now be written.
 */
describe('planRateEdits', () => {
  const row = (code: string, rate: string | null, draft: string) => ({ code, rate, draft });

  it('writes a changed, valid draft', () => {
    const { edits, invalid } = planRateEdits([row('KES', null, '0.007752')], 'USD');
    expect(edits).toEqual([{ from: 'KES', rate: '0.007752' }]);
    expect(invalid).toEqual([]);
  });

  it('REGRESSION: a blank field is left "Not set", never written as 0', () => {
    const { edits, invalid } = planRateEdits([row('KES', null, '   ')], 'USD');
    expect(edits).toEqual([]);
    expect(invalid).toEqual([]);
  });

  it('does not restamp an unchanged rate with today', () => {
    expect(planRateEdits([row('KES', '0.007752', '0.007752')], 'USD').edits).toEqual([]);
    // Whitespace around an unchanged value is still unchanged.
    expect(planRateEdits([row('KES', '0.007752', ' 0.007752 ')], 'USD').edits).toEqual([]);
  });

  it('refuses anything that is not a positive decimal', () => {
    const rows = [
      row('A', null, 'abc'),
      row('B', null, '-1'),
      row('C', null, '0'),
      row('D', null, '1.2345678'),
      row('E', null, '1e3'),
    ];
    const { edits, invalid } = planRateEdits(rows, 'USD');
    expect(edits).toEqual([]);
    expect(invalid).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('never writes the quote currency against itself', () => {
    // 1 by definition; a stored USD->USD row would be a second answer.
    expect(planRateEdits([row('USD', null, '1')], 'USD').edits).toEqual([]);
  });

  it('mirrors the DTO pattern exactly (6dp, positive)', () => {
    expect(isValidRate('153.5')).toBe(true);
    expect(isValidRate('0.000001')).toBe(true);
    expect(isValidRate('0000.000001')).toBe(true);
    expect(isValidRate('0.000000')).toBe(false);
    expect(isValidRate('0000.000000')).toBe(false);
    expect(isValidRate('0.0000001')).toBe(false);
    expect(isValidRate('')).toBe(false);
    expect(isValidRate('.5')).toBe(false);
  });

  /**
   * R120-30: the mirror claimed "Decimal(10,6)" but only bounded the 6 decimal
   * places — the integer part was an unbounded `\d+`. currency_rates.rate is
   * DECIMAL(10,6) (max 9999.999999), so an extra-digit typo was PUT, overflowed
   * the column and came back as a 500 with no field named. The screen must flag
   * it before the request.
   */
  it('REGRESSION: refuses a rate the DECIMAL(10,6) column cannot hold', () => {
    expect(isValidRate('10000')).toBe(false);
    expect(isValidRate('16250')).toBe(false);
    expect(isValidRate('99999.5')).toBe(false);
    // The largest value the column CAN hold is still accepted.
    expect(isValidRate('9999.999999')).toBe(true);
  });

  it('REGRESSION: an over-wide draft lands in `invalid`, so Save cannot proceed', () => {
    const { edits, invalid } = planRateEdits([row('IDR', null, '16250')], 'USD');
    expect(edits).toEqual([]);
    expect(invalid).toEqual(['IDR']);
  });
});
