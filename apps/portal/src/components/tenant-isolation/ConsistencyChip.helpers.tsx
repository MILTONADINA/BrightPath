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
import type { ConsistencyChipProps } from './ConsistencyChip';

type ChipColor = 'default' | 'info' | 'warning' | 'success';

interface ChipSpec {
  text: string;
  icon: ReactElement;
  color: ChipColor;
}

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

/**
 * The server's `label` is already the highest-precedence state
 * (report-consistency.helper.ts PRECEDENCE) and `statement` describes that
 * label, so the chip follows `label` and never re-ranks `labels`.
 */
function reportSpec(consistency: ReportConsistency, cap?: number | null): ChipSpec {
  const label: ReportStateLabel = consistency.label;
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

export function chipSpec(props: ConsistencyChipProps): ChipSpec {
  return props.kind === 'page'
    ? pageSpec(props.consistency, props.asOf, props.cappedAt)
    : reportSpec(props.consistency, props.cappedAt);
}
