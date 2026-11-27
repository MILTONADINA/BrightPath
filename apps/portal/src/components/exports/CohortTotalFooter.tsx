import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { formatExactMoneyForDisplay } from '@/lib/exact-money-display';
import { formatCohortAsOf } from '@/lib/cohort-exports/state-labels';
import type {
  CohortTotalsEnvelope,
  LabelledAmount,
} from '@/lib/cohort-exports/types';

/**
 * BPB-API-COHORT-EXPORT US-52.1 / FR-002 table footer.
 *
 * - "Showing a-b of N (as of <date, time>)" plus scope appears ONLY when the envelope is
 *   a SNAPSHOT with an authoritative `cohort_total` and an `as_of` (O-52-3: SNAPSHOT
 *   only for any total that claims completeness).
 * - Otherwise the footer uses "Page total" wording for `page_count`, which is never
 *   labelled as a total of the cohort; a LIVE list adds "Live list, totals may change".
 * - Money is shown one line per currency and never summed across currencies; a cohort
 *   amount appears only beside an authoritative snapshot.
 */

export interface CohortTotalFooterProps {
  envelope: CohortTotalsEnvelope;
  /** 1-based position of the first row on this page. */
  rangeStart?: number;
  /** Human description of the scope the snapshot total was counted under. */
  scopeLabel?: string;
}

export const LIVE_LIST_COPY = 'Live list, totals may change';

export function isAuthoritativeCohortTotal(envelope: CohortTotalsEnvelope): boolean {
  return (
    envelope.completeness === 'SNAPSHOT' &&
    typeof envelope.cohort_total === 'number' &&
    formatCohortAsOf(envelope.as_of) !== null
  );
}

function amountText(a: LabelledAmount): string {
  const formatted = formatExactMoneyForDisplay(a.amount, { minimumFractionDigits: 2 });
  return `${a.currency} ${formatted ?? a.amount}`;
}

export function cohortRangeText(
  envelope: CohortTotalsEnvelope,
  rangeStart: number,
): string {
  const total = (envelope.cohort_total ?? 0).toLocaleString();
  if (envelope.page_count <= 0) return `Showing 0 of ${total}`;
  const start = Math.max(1, Math.trunc(rangeStart));
  const end = start + envelope.page_count - 1;
  return `Showing ${start.toLocaleString()}-${end.toLocaleString()} of ${total}`;
}

export function CohortTotalFooter({
  envelope,
  rangeStart = 1,
  scopeLabel,
}: CohortTotalFooterProps) {
  const authoritative = isAuthoritativeCohortTotal(envelope);
  const asOf = formatCohortAsOf(envelope.as_of);
  const scope = scopeLabel ?? `scope ${envelope.scope_digest.slice(0, 8)}`;
  const pageAmounts = envelope.page_amounts ?? [];
  const cohortAmounts = authoritative ? envelope.cohort_amounts ?? [] : [];

  return (
    <Box
      component="footer"
      role="status"
      aria-live="polite"
      data-testid="cohort-total-footer"
      sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, py: 1.5, px: 2 }}
    >
      {authoritative ? (
        <>
          <Typography variant="body2" data-testid="cohort-total-range">
            {`${cohortRangeText(envelope, rangeStart)} (as of ${asOf})`}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {`Scope: ${scope}`}
          </Typography>
        </>
      ) : (
        <Typography variant="body2" data-testid="cohort-page-total">
          {`Page total: ${envelope.page_count.toLocaleString()} ${
            envelope.page_count === 1 ? 'row' : 'rows'
          } on this page`}
        </Typography>
      )}
      {envelope.completeness === 'LIVE' && (
        <Typography variant="caption" color="text.secondary" data-testid="cohort-live-note">
          {LIVE_LIST_COPY}
        </Typography>
      )}
      {pageAmounts.map((a) => (
        <Typography key={`page-${a.currency}`} variant="body2" data-testid="cohort-page-amount">
          {`Page total (${a.currency}): ${amountText(a)}`}
        </Typography>
      ))}
      {cohortAmounts.map((a) => (
        <Typography key={`cohort-${a.currency}`} variant="body2" data-testid="cohort-total-amount">
          {`Cohort total (${a.currency}) as of ${asOf}: ${amountText(a)}`}
        </Typography>
      ))}
    </Box>
  );
}

export default CohortTotalFooter;
