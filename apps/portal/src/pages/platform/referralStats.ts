// Aggregate stats for the referral-program summary cards. Derived locally
// from the partner + referral arrays the page already loads; switch to a
// backend `/platform/referrals/stats` endpoint once one exists.

import { normalizeReferralCurrency } from './referralPayout';
import { sumExactMoney } from '@/lib/exact-money';

export interface ReferralStatsInput {
  currency?: string | null;
  is_active?: boolean;
  status?: string;
  total_earned?: string | null;
  /** Settled out-of-band transfers recorded against the partner. */
  total_paid?: string | null;
  pending_payout?: string | null;
}

export interface ReferralStats {
  activePartners: number;
  totalPartners: number;
  totalReferrals: number;
  pendingReferrals: number;
  moneyByCurrency: Array<{
    currency: string;
    totalEarned: string;
    totalPaid: string;
    pendingPayouts: string;
  }>;
  currencyMissingPartners: number;
}

export function computeReferralStats(
  partnersList: ReferralStatsInput[],
  referralsList: ReferralStatsInput[],
): ReferralStats {
  const grouped = new Map<string, { totalEarned: string; totalPaid: string; pendingPayouts: string }>();
  let currencyMissingPartners = 0;
  for (const partner of partnersList) {
    const currency = normalizeReferralCurrency(partner.currency);
    if (!currency) {
      currencyMissingPartners += 1;
      continue;
    }
    const totals = grouped.get(currency) ?? { totalEarned: '0.00', totalPaid: '0.00', pendingPayouts: '0.00' };
    totals.totalEarned = sumExactMoney([totals.totalEarned, partner.total_earned ?? '0.00'], 'referral earned');
    totals.totalPaid = sumExactMoney([totals.totalPaid, partner.total_paid ?? '0.00'], 'referral paid');
    totals.pendingPayouts = sumExactMoney([totals.pendingPayouts, partner.pending_payout ?? '0.00'], 'referral pending');
    grouped.set(currency, totals);
  }

  return {
    activePartners: partnersList.filter((p) => p.is_active).length,
    totalPartners: partnersList.length,
    totalReferrals: referralsList.length,
    pendingReferrals: referralsList.filter((r) => r.status === 'pending').length,
    // Never add unlike denominations. Each unit gets its own subtotal, and
    // legacy rows with no unit are reported instead of silently labelled.
    moneyByCurrency: [...grouped.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([currency, totals]) => ({ currency, ...totals })),
    currencyMissingPartners,
  };
}
