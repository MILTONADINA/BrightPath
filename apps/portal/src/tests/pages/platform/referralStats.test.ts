import { describe, expect, it } from 'vitest';
import { computeReferralStats } from '@/pages/platform/referralStats';

describe('computeReferralStats currency truth', () => {
  it('groups unlike currencies instead of adding them together', () => {
    const stats = computeReferralStats(
      [
        { currency: 'USD', is_active: true, total_earned: '100.00', total_paid: '20.00', pending_payout: '80.00' },
        { currency: 'KES', is_active: true, total_earned: '5000.00', total_paid: '1000.00', pending_payout: '4000.00' },
        { currency: 'usd', is_active: false, total_earned: '50.00', total_paid: '10.00', pending_payout: '40.00' },
        { currency: null, is_active: true, total_earned: '999999.00', pending_payout: '999999.00' },
      ],
      [{ status: 'pending' }, { status: 'converted' }],
    );

    expect(stats.moneyByCurrency).toEqual([
      { currency: 'KES', totalEarned: '5000.00', totalPaid: '1000.00', pendingPayouts: '4000.00' },
      { currency: 'USD', totalEarned: '150.00', totalPaid: '30.00', pendingPayouts: '120.00' },
    ]);
    expect(stats.currencyMissingPartners).toBe(1);
    expect(stats).not.toHaveProperty('totalEarned');
  });
});
