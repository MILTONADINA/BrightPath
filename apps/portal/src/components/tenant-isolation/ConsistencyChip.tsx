import Chip from '@mui/material/Chip';
import type { PageConsistency } from '@/lib/api/tenant-isolation-audit';
import type { ReportConsistency } from '@/lib/api/tenant-isolation-reports';
import { chipSpec } from './ConsistencyChip.helpers';

/**
 * Feature 37 FR-011 / US-37.4 (spec Screen Requirements): every report or list
 * shows a visible consistency chip, text plus icon (WCAG 2.2 AA: never colour
 * alone), coloured only through theme tokens.
 *
 * Spec wording: "Live view", "Snapshot of <as_of>", "First 100 of an
 * estimated cohort - not complete". The spec gives no wording for the
 * source-changed, scope-changed and timed-out report states, so the chip shows
 * the backend's own `statement` for them; STATIC_BOUNDED (a page semantic the
 * spec does not word) is shown as "Bounded list".
 */

export type ConsistencyChipProps =
  | { kind: 'page'; consistency: PageConsistency; asOf?: string | null; cappedAt?: number | null }
  | { kind: 'report'; consistency: ReportConsistency; cappedAt?: number | null };

export function ConsistencyChip(props: ConsistencyChipProps) {
  const spec = chipSpec(props);
  return (
    <Chip
      data-testid="consistency-chip"
      icon={spec.icon}
      label={spec.text}
      color={spec.color}
      variant="outlined"
      size="small"
      role="status"
      sx={{ maxWidth: '100%', '& .MuiChip-label': { whiteSpace: 'normal' } }}
    />
  );
}

export default ConsistencyChip;
