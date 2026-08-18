// Aggregate stats for the referral-program summary cards. Derived locally
// from the partner + referral arrays the page already loads; switch to a
// backend `/platform/referrals/stats` endpoint once one exists.

export interface ReferralStatsInput {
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
  /** Commission the partners have EARNED — a liability, not a settlement. */
  totalEarned: number;
  /** Commission actually paid out, proven by a recorded transfer reference. */
  totalPaid: number;
  pendingPayouts: number;
}

export function computeReferralStats(
  partnersList: ReferralStatsInput[],
  referralsList: ReferralStatsInput[],
): ReferralStats {
  return {
    activePartners: partnersList.filter((p) => p.is_active).length,
    totalPartners: partnersList.length,
    totalReferrals: referralsList.length,
    pendingReferrals: referralsList.filter((r) => r.status === 'pending').length,
    // Earned and paid are DIFFERENT numbers and must never share a label:
    // reporting earned commission as "Total Paid" reported an unsettled
    // liability as money already out the door.
    totalEarned: partnersList.reduce((s, p) => s + (p.total_earned || 0), 0),
    totalPaid: partnersList.reduce((s, p) => s + (p.total_paid || 0), 0),
    pendingPayouts: partnersList.reduce((s, p) => s + (p.pending_payout || 0), 0),
  };
}
