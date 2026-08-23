// Aggregate stats for the referral-program summary cards. Derived locally
// from the partner + referral arrays the page already loads; switch to a
// backend `/platform/referrals/stats` endpoint once one exists.

import { normalizeReferralCurrency, roundMoney } from './referralPayout';

export interface ReferralStatsInput {
  currency?: string | null;
  is_active?: boolean;
  status?: string;
  total_earned?: number | null;
  /** Settled out-of-band transfers recorded against the partner. */
  total_paid?: number | null;
  pending_payout?: number | null;
}

export interface ReferralStats {
  activePartners: number;
  totalPartners: number;
  totalReferrals: number;
  pendingReferrals: number;
  moneyByCurrency: Array<{
    currency: string;
    totalEarned: number;
    totalPaid: number;
    pendingPayouts: number;
  }>;
  currencyMissingPartners: number;
}

export function computeReferralStats(
  partnersList: ReferralStatsInput[],
  referralsList: ReferralStatsInput[],
): ReferralStats {
  const grouped = new Map<string, { totalEarned: number; totalPaid: number; pendingPayouts: number }>();
  let currencyMissingPartners = 0;
  for (const partner of partnersList) {
    const currency = normalizeReferralCurrency(partner.currency);
    if (!currency) {
      currencyMissingPartners += 1;
      continue;
    }
    const totals = grouped.get(currency) ?? { totalEarned: 0, totalPaid: 0, pendingPayouts: 0 };
    totals.totalEarned = roundMoney(totals.totalEarned + (partner.total_earned || 0));
    totals.totalPaid = roundMoney(totals.totalPaid + (partner.total_paid || 0));
    totals.pendingPayouts = roundMoney(totals.pendingPayouts + (partner.pending_payout || 0));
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
