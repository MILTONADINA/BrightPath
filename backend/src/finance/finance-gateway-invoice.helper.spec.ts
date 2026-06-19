import {
  toStripeMinorUnit,
  isValidChargeAmount,
} from './finance-gateway-invoice.helper';

describe('finance-gateway-invoice.helper', () => {
  describe('toStripeMinorUnit (R68-03)', () => {
    it('multiplies by 100 for normal two-decimal currencies', () => {
      expect(toStripeMinorUnit(100, 'usd')).toBe(10000);
      expect(toStripeMinorUnit(1500.5, 'kes')).toBe(150050);
      expect(toStripeMinorUnit(9.99, 'eur')).toBe(999);
    });

    it('does NOT multiply zero-decimal currencies (the 100x African overcharge)', () => {
      // UGX/RWF/XOF/XAF etc. are billed in the major unit.
      expect(toStripeMinorUnit(5000, 'ugx')).toBe(5000);
      expect(toStripeMinorUnit(2500, 'rwf')).toBe(2500);
      expect(toStripeMinorUnit(10000, 'xof')).toBe(10000);
      expect(toStripeMinorUnit(750, 'xaf')).toBe(750);
      expect(toStripeMinorUnit(123.6, 'jpy')).toBe(124); // rounds, no x100
    });

    it('multiplies three-decimal currencies by 1000 rounded to the nearest 10', () => {
      expect(toStripeMinorUnit(10, 'bhd')).toBe(10000);
      expect(toStripeMinorUnit(1.234, 'kwd')).toBe(1230); // 1234 -> nearest 10
    });

    it('is case-insensitive and tolerates an empty currency', () => {
      expect(toStripeMinorUnit(10, 'UGX')).toBe(10);
      expect(toStripeMinorUnit(10, '')).toBe(1000);
    });
  });

  describe('isValidChargeAmount', () => {
    it('accepts a positive amount within the balance (epsilon tolerated)', () => {
      expect(isValidChargeAmount(50, 100)).toBe(true);
      expect(isValidChargeAmount(100.001, 100)).toBe(true);
    });

    it('rejects zero, negative, non-finite, or over-balance amounts', () => {
      expect(isValidChargeAmount(0, 100)).toBe(false);
      expect(isValidChargeAmount(-5, 100)).toBe(false);
      expect(isValidChargeAmount(Number.NaN, 100)).toBe(false);
      expect(isValidChargeAmount(150, 100)).toBe(false);
    });
  });
});
