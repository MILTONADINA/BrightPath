/**
 * FR-012 (BP-BLUEPRINT-0732-001): the donations prototype never invents a
 * currency and never sums across currencies; a missing currency is shown as
 * not recorded instead of the fee-ledger default.
 */
import { describe, it, expect } from 'vitest';
import {
  formatAlumniDonationMoney,
  formatAlumniDonationTotal,
} from '@/pages/alumni/international/donation-money';

describe('FR-012 donation money honesty', () => {
  it('shows the recorded currency code with the exact amount', () => {
    expect(formatAlumniDonationMoney('1500.5', 'ngn')).toBe('NGN 1500.50');
  });

  it('never defaults a missing currency', () => {
    expect(formatAlumniDonationMoney('20.00', null)).toBe('20.00 (currency not recorded)');
    expect(formatAlumniDonationMoney('20.00', null)).not.toMatch(/KES|KSh|\$/);
  });

  it('refuses an inexact or missing amount', () => {
    expect(formatAlumniDonationMoney('1.234', 'USD')).toBe('Amount unavailable');
    expect(formatAlumniDonationMoney(null, 'USD')).toBe('Amount unavailable');
  });

  it('keeps mixed denominations as separate lines', () => {
    expect(
      formatAlumniDonationTotal(null, null, [
        { currency: 'GHS', amount: '10.00' },
        { currency: 'ZAR', amount: '5.00' },
      ]),
    ).toBe('GHS 10.00 + ZAR 5.00');
    expect(formatAlumniDonationTotal(null, null, [])).toBe('Amount unavailable');
    expect(formatAlumniDonationTotal('30.00', 'RWF', [])).toBe('RWF 30.00');
  });
});
