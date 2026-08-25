import { describe, expect, it } from 'vitest';
import {
  formatProcurementBuckets,
  formatProcurementMoney,
} from '@/lib/procurement-money';

describe('procurement money presentation', () => {
  it('formats exact decimal text without losing large cents', () => {
    expect(formatProcurementMoney('90071992547409.91', 'USD')).toBe(
      '$ 90,071,992,547,409.91',
    );
  });

  it('fails closed when a legacy row has no immutable currency', () => {
    expect(formatProcurementMoney('120000.00', null)).toBe(
      'Currency unavailable',
    );
  });

  it('keeps separate currency buckets rather than adding unlike units', () => {
    expect(
      formatProcurementBuckets([
        { currency: 'NGN', amount: '812500.00' },
        { currency: 'USD', amount: '10.25' },
      ]),
    ).toBe('₦ 812,500 + $ 10.25');
  });

  it('does not invent a zero when there are no measured rows', () => {
    expect(formatProcurementBuckets([])).toBe('No measured orders');
  });
});
