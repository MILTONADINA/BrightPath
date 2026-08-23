import { describe, expect, it } from 'vitest';
import { computeReferralStats } from '@/pages/platform/referralStats';

describe('computeReferralStats currency truth', () => {
  it('groups unlike currencies instead of adding them together', () => {
    const stats = computeReferralStats(
      [
        { currency: 'USD', is_active: true, total_earned: 100, total_paid: 20, pending_payout: 80 },
        { currency: 'KES', is_active: true, total_earned: 5000, total_paid: 1000, pending_payout: 4000 },
        { currency: 'usd', is_active: false, total_earned: 50, total_paid: 10, pending_payout: 40 },
        { currency: null, is_active: true, total_earned: 999999, pending_payout: 999999 },
      ],
      [{ status: 'pending' }, { status: 'converted' }],
    );

    expect(stats.moneyByCurrency).toEqual([
      { currency: 'KES', totalEarned: 5000, totalPaid: 1000, pendingPayouts: 4000 },
      { currency: 'USD', totalEarned: 150, totalPaid: 30, pendingPayouts: 120 },
    ]);
    expect(stats.currencyMissingPartners).toBe(1);
    expect(stats).not.toHaveProperty('totalEarned');
  });
});
