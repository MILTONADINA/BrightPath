import Chip from '@mui/material/Chip';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import InboxIcon from '@mui/icons-material/Inbox';
import SyncProblemIcon from '@mui/icons-material/SyncProblem';
import TimerOffIcon from '@mui/icons-material/TimerOff';
import ListAltIcon from '@mui/icons-material/ListAlt';
import { format } from 'date-fns';
import type { ReactElement } from 'react';
import type { PageConsistency } from '@/lib/api/tenant-isolation-audit';
import type { ReportConsistency, ReportStateLabel } from '@/lib/api/tenant-isolation-reports';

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
type ChipColor = 'default' | 'info' | 'warning' | 'success';

interface ChipSpec {
  text: string;
  icon: ReactElement;
  color: ChipColor;
}

export type ConsistencyChipProps =
  | { kind: 'page'; consistency: PageConsistency; asOf?: string | null; cappedAt?: number | null }
  | { kind: 'report'; consistency: ReportConsistency; cappedAt?: number | null };

export function formatAsOf(asOf: string | null | undefined): string {
  if (!asOf) return 'an unknown time';
  const date = new Date(asOf);
  return Number.isNaN(date.getTime()) ? asOf : format(date, 'yyyy-MM-dd HH:mm');
}

const capped = (cap?: number | null): ChipSpec => ({
  text: `First ${cap ?? 100} of an estimated cohort - not complete`,
  icon: <WarningAmberIcon fontSize="small" />,
  color: 'warning',
});

function pageSpec(consistency: PageConsistency, asOf?: string | null, cap?: number | null): ChipSpec {
  if (cap) return capped(cap);
  if (consistency === 'SNAPSHOT') {
    return { text: `Snapshot of ${formatAsOf(asOf)}`, icon: <CameraAltIcon fontSize="small" />, color: 'success' };
  }
  if (consistency === 'STATIC_BOUNDED') {
    return { text: 'Bounded list', icon: <ListAltIcon fontSize="small" />, color: 'default' };
  }
  return { text: 'Live view', icon: <AutorenewIcon fontSize="small" />, color: 'info' };
}

/** Report state priority: a qualifying state always outranks LIVE/SNAPSHOT. */
const QUALIFYING: readonly ReportStateLabel[] = ['TIMED_OUT', 'SCOPE_CHANGED', 'SOURCE_CHANGED', 'ESTIMATE', 'CAPPED', 'EMPTY'];

function reportSpec(consistency: ReportConsistency, cap?: number | null): ChipSpec {
  const present = new Set<ReportStateLabel>([consistency.label, ...(consistency.labels ?? [])]);
  const label = QUALIFYING.find((l) => present.has(l)) ?? consistency.label;
  switch (label) {
    case 'ESTIMATE':
    case 'CAPPED':
      return capped(cap);
    case 'EMPTY':
      return { text: 'No authorized records', icon: <InboxIcon fontSize="small" />, color: 'default' };
    case 'TIMED_OUT':
      return { text: consistency.statement, icon: <TimerOffIcon fontSize="small" />, color: 'warning' };
    case 'SCOPE_CHANGED':
    case 'SOURCE_CHANGED':
      return { text: consistency.statement, icon: <SyncProblemIcon fontSize="small" />, color: 'warning' };
    case 'SNAPSHOT':
      return pageSpec('SNAPSHOT', consistency.as_of);
    default:
      return pageSpec('LIVE_KEYSET');
  }
}

export function consistencyChipText(props: ConsistencyChipProps): string {
  return chipSpec(props).text;
}

function chipSpec(props: ConsistencyChipProps): ChipSpec {
  return props.kind === 'page'
    ? pageSpec(props.consistency, props.asOf, props.cappedAt)
    : reportSpec(props.consistency, props.cappedAt);
}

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
