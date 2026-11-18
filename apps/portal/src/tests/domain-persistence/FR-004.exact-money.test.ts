/**
 * FR-004 (BP-BLUEPRINT-0032-001 / BP-BLUEPRINT-0032-AC-001): money keeps its
 * exact Decimal string and currency on the portal; different currencies are
 * never combined; a country default never reinterprets a stored value.
 */
import { describe, expect, it } from 'vitest';
import {
  AMOUNT_UNAVAILABLE,
  ExactMoneyError,
  compareExactMoney,
  displayCurrency,
  formatExactMoney,
  formatExactMoneyOrUnavailable,
  parseExactMoney,
  sumExactMoney,
  totalsByCurrency,
} from '@/lib/domain-persistence/exact-money';

describe('FR-004 exact money on the portal', () => {
  it('round-trips Decimal JSON strings byte-identically, including fractional boundaries', () => {
    for (const amount of ['0.1', '0.2', '1250.5000', '-0.0001', '99999999999999999.9999', '0']) {
      const wire = JSON.parse(JSON.stringify({ amount, currency: 'KES' }));
      expect(parseExactMoney(wire).amount).toBe(amount);
    }
  });

  it('refuses a JS number amount even when it looks whole', () => {
    expect(() => parseExactMoney({ amount: 100, currency: 'KES' })).toThrow(ExactMoneyError);
    expect(() => parseExactMoney({ amount: '1e3', currency: 'KES' })).toThrow(ExactMoneyError);
    expect(() => parseExactMoney({ amount: '10.00', currency: 'kes' })).toThrow(ExactMoneyError);
  });

  it('adds exactly where floats would drift', () => {
    const total = sumExactMoney([
      { amount: '0.1', currency: 'UGX' },
      { amount: '0.2', currency: 'UGX' },
    ]);
    expect(total).toEqual({ amount: '0.3', currency: 'UGX' });
  });

  it('keeps the widest scale and handles negatives', () => {
    expect(
      sumExactMoney([
        { amount: '10.5', currency: 'NGN' },
        { amount: '-0.125', currency: 'NGN' },
      ])
    ).toEqual({ amount: '10.375', currency: 'NGN' });
  });

  it('rejects combining different currencies without a versioned conversion', () => {
    expect(
      sumExactMoney([
        { amount: '1.00', currency: 'KES' },
        { amount: '1.00', currency: 'TZS' },
      ])
    ).toEqual({ error: 'CURRENCY_MIX_REJECTED' });
    expect(compareExactMoney({ amount: '1', currency: 'KES' }, { amount: '1', currency: 'UGX' })).toEqual({
      error: 'CURRENCY_MIX_REJECTED',
    });
  });

  it('shows several currencies side by side, one total per currency', () => {
    expect(
      totalsByCurrency([
        { amount: '1.50', currency: 'KES' },
        { amount: '2', currency: 'GHS' },
        { amount: '0.50', currency: 'KES' },
      ])
    ).toEqual([
      { amount: '2.00', currency: 'KES' },
      { amount: '2', currency: 'GHS' },
    ]);
  });

  it('never lets a country default reinterpret the stored currency', () => {
    expect(displayCurrency({ amount: '5.00', currency: 'XOF' }, 'NGN')).toBe('XOF');
  });

  it('always shows the currency and every stored fraction digit', () => {
    expect(formatExactMoney({ amount: '1250000.5000', currency: 'KES' })).toBe('KES 1,250,000.5000');
    expect(formatExactMoney({ amount: '-12', currency: 'ZAR' })).toBe('ZAR -12');
  });

  it('shows an inexact wire value as unavailable instead of a guessed number', () => {
    expect(formatExactMoneyOrUnavailable({ amount: 12.5, currency: 'KES' })).toBe(AMOUNT_UNAVAILABLE);
    expect(formatExactMoneyOrUnavailable({ amount: '12.50', currency: undefined })).toBe(AMOUNT_UNAVAILABLE);
  });
});
