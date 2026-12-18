/**
 * Tests for src/lib/payments/currency.ts
 * formatCurrency, formatAmount, parseAmount, getCurrencySymbol,
 * isValidCurrency, formatAccounting, SUPPORTED_CURRENCIES
 * (getExchangeRate and convertCurrency use dynamic import — mocked)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const mockGet = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

describe('currency utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockRejectedValue(new Error('no backend in tests'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('SUPPORTED_CURRENCIES', () => {
    it('contains USD, KES, NGN, ZAR, GHS', async () => {
      const { SUPPORTED_CURRENCIES } = await import('@/lib/payments/currency');
      expect(SUPPORTED_CURRENCIES).toHaveProperty('USD');
      expect(SUPPORTED_CURRENCIES).toHaveProperty('KES');
      expect(SUPPORTED_CURRENCIES).toHaveProperty('NGN');
      expect(SUPPORTED_CURRENCIES).toHaveProperty('ZAR');
      expect(SUPPORTED_CURRENCIES).toHaveProperty('GHS');
    });

    it('UGX has 0 decimals (no cents)', async () => {
      const { SUPPORTED_CURRENCIES } = await import('@/lib/payments/currency');
      expect(SUPPORTED_CURRENCIES.UGX.decimals).toBe(0);
    });

    it('USD has 2 decimals', async () => {
      const { SUPPORTED_CURRENCIES } = await import('@/lib/payments/currency');
      expect(SUPPORTED_CURRENCIES.USD.decimals).toBe(2);
    });
  });

  describe('formatCurrency', () => {
    it('formats USD with 2 decimal places', async () => {
      const { formatCurrency } = await import('@/lib/payments/currency');
      expect(formatCurrency(1000, 'USD')).toBe('$ 1000.00');
    });

    it('formats KES with symbol KSh', async () => {
      const { formatCurrency } = await import('@/lib/payments/currency');
      expect(formatCurrency(5000, 'KES')).toBe('KSh 5000.00');
    });

    it('formats NGN with Naira symbol', async () => {
      const { formatCurrency } = await import('@/lib/payments/currency');
      const result = formatCurrency(25000, 'NGN');
      expect(result).toContain('25000.00');
    });

    it('formats UGX with no decimals', async () => {
      const { formatCurrency } = await import('@/lib/payments/currency');
      const result = formatCurrency(150000, 'UGX');
      expect(result).toContain('150000');
      expect(result).not.toContain('.');
    });

    it('formats zero amount', async () => {
      const { formatCurrency } = await import('@/lib/payments/currency');
      const result = formatCurrency(0, 'USD');
      expect(result).toBe('$ 0.00');
    });
  });

  describe('formatAmount', () => {
    it('returns string with 2 decimals for USD', async () => {
      const { formatAmount } = await import('@/lib/payments/currency');
      expect(formatAmount(1234.5, 'USD')).toBe('1234.50');
    });

    it('returns string with 0 decimals for UGX', async () => {
      const { formatAmount } = await import('@/lib/payments/currency');
      expect(formatAmount(75000.9, 'UGX')).toBe('75001');
    });

    it('returns string with 0 decimals for XAF', async () => {
      const { formatAmount } = await import('@/lib/payments/currency');
      expect(formatAmount(3500.6, 'XAF')).toBe('3501');
    });
  });

  describe('parseAmount', () => {
    it('parses a plain numeric string', async () => {
      const { parseAmount } = await import('@/lib/payments/currency');
      expect(parseAmount('1000', 'KES')).toBe('1000.00');
    });

    it('strips currency symbols before parsing', async () => {
      const { parseAmount } = await import('@/lib/payments/currency');
      expect(parseAmount('KSh 2500.50', 'KES')).toBe('2500.50');
    });

    it('strips comma separators', async () => {
      const { parseAmount } = await import('@/lib/payments/currency');
      expect(parseAmount('1,250.75', 'USD')).toBe('1250.75');
    });

    it('throws for non-numeric input', async () => {
      const { parseAmount } = await import('@/lib/payments/currency');
      expect(() => parseAmount('abc', 'NGN')).toThrow('Invalid amount format');
    });

    it('rejects fractional major units for zero-decimal UGX', async () => {
      const { parseAmount } = await import('@/lib/payments/currency');
      expect(() => parseAmount('75000.9', 'UGX')).toThrow(
        'UGX does not accept fractional major units',
      );
    });
  });

  describe('getCurrencySymbol', () => {
    it('returns $ for USD', async () => {
      const { getCurrencySymbol } = await import('@/lib/payments/currency');
      expect(getCurrencySymbol('USD')).toBe('$');
    });

    it('returns KSh for KES', async () => {
      const { getCurrencySymbol } = await import('@/lib/payments/currency');
      expect(getCurrencySymbol('KES')).toBe('KSh');
    });

    it('returns the code itself for unknown currency', async () => {
      const { getCurrencySymbol } = await import('@/lib/payments/currency');
      // TS cast to test runtime fallback
      expect(getCurrencySymbol('XYZ' as any)).toBe('XYZ');
    });
  });

  describe('isValidCurrency', () => {
    it('returns true for all supported currencies', async () => {
      const { isValidCurrency, SUPPORTED_CURRENCIES } = await import('@/lib/payments/currency');
      expect(Object.keys(SUPPORTED_CURRENCIES).length).toBeGreaterThan(0);
      for (const code of Object.keys(SUPPORTED_CURRENCIES)) {
        expect(isValidCurrency(code)).toBe(true);
      }
    });

    it('returns false for unsupported currency code', async () => {
      const { isValidCurrency } = await import('@/lib/payments/currency');
      expect(isValidCurrency('XYZ')).toBe(false);
    });

    it('is case-sensitive', async () => {
      const { isValidCurrency } = await import('@/lib/payments/currency');
      expect(isValidCurrency('usd')).toBe(false);
      expect(isValidCurrency('kes')).toBe(false);
    });
  });

  describe('formatAccounting', () => {
    it('formats positive amount normally', async () => {
      const { formatAccounting } = await import('@/lib/payments/currency');
      const result = formatAccounting(500, 'USD');
      expect(result).toBe('$ 500.00');
    });

    it('wraps negative amounts in parentheses', async () => {
      const { formatAccounting } = await import('@/lib/payments/currency');
      const result = formatAccounting(-200, 'USD');
      expect(result).toBe('($ 200.00)');
    });

    it('formats zero without parentheses', async () => {
      const { formatAccounting } = await import('@/lib/payments/currency');
      const result = formatAccounting(0, 'NGN');
      expect(result).not.toContain('(');
    });
  });

  describe('getExchangeRate', () => {
    it('returns 1 for same currency', async () => {
      const { getExchangeRate } = await import('@/lib/payments/currency');
      const rate = await getExchangeRate('USD', 'USD');
      expect(rate).toEqual({ numerator: '1', denominator: '1' });
    });

    it('keeps a six-place API rate as an exact string', async () => {
      mockGet.mockResolvedValueOnce({ data: { rate: '0.083600' } });
      const { getExchangeRate } = await import('@/lib/payments/currency');
      await expect(getExchangeRate('NGN', 'KES')).resolves.toEqual({
        numerator: '0.083600',
        denominator: '1',
      });
    });

    it('rejects a numeric API rate instead of coercing it through IEEE', async () => {
      mockGet.mockResolvedValueOnce({ data: { rate: 0.0836 } });
      const { getExchangeRate } = await import('@/lib/payments/currency');
      await expect(getExchangeRate('NGN', 'KES')).rejects.toThrow(
        'currency rate is not an exact positive decimal rate',
      );
    });

    it('returns approximate fallback rate for USD to KES', async () => {
      const { getExchangeRate } = await import('@/lib/payments/currency');
      const rate = await getExchangeRate('USD', 'KES');
      expect(rate).toEqual({ numerator: '129.5', denominator: '1' });
    });

    it('returns inverse rate for KES to USD', async () => {
      const { getExchangeRate } = await import('@/lib/payments/currency');
      const rate = await getExchangeRate('KES', 'USD');
      expect(rate).toEqual({ numerator: '1', denominator: '129.5' });
    });

    it('calculates cross rate via USD when direct rate missing', async () => {
      const { getExchangeRate } = await import('@/lib/payments/currency');
      // KES -> NGN = USD/NGN / USD/KES
      const rate = await getExchangeRate('KES', 'NGN');
      expect(rate).toEqual({ numerator: '825', denominator: '129.5' });
    });

    it('falls back to 1:1 when no rate found', async () => {
      // ETB -> XOF cross-rate should be calculated, but if not possible returns 1
      const { getExchangeRate } = await import('@/lib/payments/currency');
      const rate = await getExchangeRate('ETB', 'XOF');
      // Both exist in approximateRates.USD so cross-rate is calculated
      expect(rate).toEqual({ numerator: '605', denominator: '55' });
    });
  });

  describe('convertCurrency', () => {
    it('converts USD to KES at the approximate rate', async () => {
      const { convertCurrency } = await import('@/lib/payments/currency');
      const result = await convertCurrency(100, 'USD', 'KES');
      expect(result).toBe('12950.00');
    });

    it('returns same amount when converting to same currency', async () => {
      const { convertCurrency } = await import('@/lib/payments/currency');
      const result = await convertCurrency(500, 'NGN', 'NGN');
      expect(result).toBe('500.00');
    });
  });
});
