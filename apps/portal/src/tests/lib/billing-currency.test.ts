import { describe, expect, it } from 'vitest';

import { formatBillingAmounts } from '@/lib/billing-currency';

describe('billing currency aggregates', () => {
  it('preserves exact wire money beyond the IEEE-754 safe range', () => {
    expect(formatBillingAmounts([
      {
        currency: 'KES',
        totalRevenue: '90071992547409.91',
        thisMonthRevenue: '100.10',
        pendingAmount: '0.00',
      },
    ], 'totalRevenue')).toBe('KSh 90,071,992,547,409.91');
  });

  it('keeps independently denominated currency buckets separate', () => {
    expect(formatBillingAmounts([
      {
        currency: 'KES',
        totalRevenue: '1000.00',
        thisMonthRevenue: '0.00',
        pendingAmount: '250.00',
      },
      {
        currency: 'USD',
        totalRevenue: '25.50',
        thisMonthRevenue: '25.50',
        pendingAmount: '0.00',
      },
    ], 'thisMonthRevenue')).toBe('KSh 0 · $ 25.5');
  });

  it('fails closed if an old backend sends numeric money', () => {
    const malformed = [{
      currency: 'USD',
      totalRevenue: 10,
      thisMonthRevenue: '0.00',
      pendingAmount: '0.00',
    }] as unknown as Parameters<typeof formatBillingAmounts>[0];

    expect(formatBillingAmounts(malformed, 'totalRevenue')).toBe(
      'Amount unavailable',
    );
  });
});
