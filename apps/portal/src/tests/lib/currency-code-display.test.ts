import { describe, expect, it } from 'vitest';

import {
  formatMoneyWithCurrencyCode,
  formatMoneyWithCurrencySymbol,
} from '@/lib/currency-code-display';

describe('exact currency text', () => {
  it('preserves very large exact decimals without an IEEE conversion', () => {
    const value = '90071992547409.91';
    expect(formatMoneyWithCurrencyCode(value, 'KES')).toBe(
      'KES 90,071,992,547,409.91',
    );
    expect(formatMoneyWithCurrencySymbol(value, 'USD')).toBe(
      '$ 90,071,992,547,409.91',
    );
  });

  it('fails closed for numeric money that is not exactly representable', () => {
    expect(formatMoneyWithCurrencyCode(0.1 + 0.2, 'KES')).toBe(
      'Amount unavailable',
    );
  });
});
