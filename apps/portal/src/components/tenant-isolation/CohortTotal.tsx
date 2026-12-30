import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { CurrencyTotal } from '@/lib/api/tenant-isolation-reports';
import { formatAsOf } from './ConsistencyChip.helpers';

/**
 * Feature 37 FR-010 / FR-011: every total names its cohort, currency and
 * as-of. Totals are rendered exactly as the server computed them, one line per
 * currency; nothing is summed or converted here (never across currencies) and
 * a live page never gets a client-side page total.
 */
export interface CohortTotalProps {
  /** Server cohort statement, e.g. "Authorized X records in 2 school(s) as of ...". */
  cohort: string;
  asOf: string | null | undefined;
  /** Server totals for the complete cohort; null when the server sent none. */
  totals: readonly CurrencyTotal[] | null;
  /** Row count of the authorized cohort, when the server stated it. */
  rowCount?: number | null;
}

export function CohortTotal({ cohort, asOf, totals, rowCount }: CohortTotalProps) {
  const asOfText = formatAsOf(asOf);
  return (
    <Box component="section" aria-label="Cohort and totals" data-testid="cohort-total" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Cohort: {cohort} (as of {asOfText})
        {typeof rowCount === 'number' ? ` - ${rowCount} record(s)` : ''}
      </Typography>
      {totals === null ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          No totals: totals are shown only when the server states them for the complete cohort.
        </Typography>
      ) : totals.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          No authorized records carry an amount in this cohort.
        </Typography>
      ) : (
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {totals.map((total) => (
            <Typography component="li" variant="body2" key={total.currency} data-testid={`cohort-total-${total.currency}`}>
              {total.currency} {total.amount} across {total.row_count} record(s), as of {asOfText}
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  );
}

export default CohortTotal;
