/**
 * Donation total from the finance ledger only (feature 44, US-44.3, SC-003).
 *
 * Renders the per-currency totals of GET /alumni/donations/stats exactly as the
 * backend states them (exact decimal strings, never summed across currencies)
 * and the count of unproved claims as text. A typed legacy amount never
 * appears here: the backend excludes it and counts it as unproved.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { AlumniDonationStats } from '@/lib/api/alumni-donation-stats';
import { formatStoredFeeMoney } from '@/lib/fee-currency';
import { unprovedText } from './LedgerDonationTotal.helpers';

export interface LedgerDonationTotalProps {
  stats: AlumniDonationStats | undefined;
  isLoading?: boolean;
  /** A denied or failed read is "unavailable", never zero. */
  isError?: boolean;
}

export function LedgerDonationTotal({ stats, isLoading, isError }: LedgerDonationTotalProps) {
  if (isError && !stats) {
    return <Typography sx={{ fontSize: '1rem', fontWeight: 600 }}>Total unavailable</Typography>;
  }
  if (isLoading || !stats) {
    return <Typography sx={{ fontSize: '1.5rem', fontWeight: 700 }}>…</Typography>;
  }
  const unproved = unprovedText(stats);
  return (
    <Box>
      {!stats.complete ? (
        <Typography sx={{ fontSize: '1rem', fontWeight: 600 }}>
          Total unavailable: too many records to total exactly
        </Typography>
      ) : stats.amountsByCurrency.length === 0 ? (
        <Typography sx={{ fontSize: '1.5rem', fontWeight: 700 }}>No settled donations</Typography>
      ) : (
        stats.amountsByCurrency.map((group) => (
          <Typography key={group.currency} sx={{ fontSize: '1.5rem', fontWeight: 700, overflowWrap: 'anywhere' }}>
            {formatStoredFeeMoney(group.amount, group.currency)}
          </Typography>
        ))
      )}
      <Typography variant="caption" color="text.secondary" component="p">
        {stats.totalDonations} settled {stats.totalDonations === 1 ? 'donation' : 'donations'} from the finance ledger
      </Typography>
      {unproved && (
        <Typography variant="caption" color="text.secondary" component="p">
          {unproved}
        </Typography>
      )}
    </Box>
  );
}
