import type { AlumniDonationStats } from '@/lib/api/alumni-donation-stats';
import { formatStoredFeeMoney } from '@/lib/fee-currency';

/** Plain-text total for compact stat tiles. */
export function ledgerTotalText(stats: AlumniDonationStats | undefined): string {
  if (!stats) return '…';
  if (!stats.complete) return 'Total unavailable';
  if (stats.amountsByCurrency.length === 0) return 'No settled donations';
  return stats.amountsByCurrency
    .map((group) => formatStoredFeeMoney(group.amount, group.currency))
    .join(' + ');
}

export function unprovedText(stats: AlumniDonationStats | undefined): string | null {
  if (!stats || stats.unprovedCount === 0) return null;
  const n = stats.unprovedCount;
  return `${n} unproved ${n === 1 ? 'claim' : 'claims'} not counted (no settlement)`;
}
