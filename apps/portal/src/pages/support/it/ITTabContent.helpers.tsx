/**
 * Helpers for the ICT support views (component-free exports kept out of the
 * .tsx component files for react-refresh/only-export-components).
 *
 * FR-007: status and priority are conveyed by their text label; colour is
 * supplementary. The portal-only `on_hold` status no longer exists (the
 * backend vocabulary is `open | in_progress | resolved | closed`).
 */
import Chip from '@mui/material/Chip';
import {
  ICT_DEVICE_STATUS_LABEL,
  ICT_PRIORITY_LABEL,
  ICT_STATUS_LABEL,
  labelOf,
} from '@/components/ict-support/ict-format';

const STATUS_COLOR: Record<string, 'default' | 'primary' | 'success' | 'warning'> = {
  open: 'warning',
  in_progress: 'primary',
  resolved: 'success',
  closed: 'default',
};

const PRIORITY_COLOR: Record<string, 'default' | 'warning' | 'error'> = {
  critical: 'error',
  high: 'warning',
};

export function getStatusBadge(status: string) {
  return (
    <Chip size="small" variant="outlined" color={STATUS_COLOR[status] ?? 'default'}
      label={`Status: ${labelOf(ICT_STATUS_LABEL, status)}`} />
  );
}

export function getPriorityBadge(priority: string) {
  return (
    <Chip size="small" variant="outlined" color={PRIORITY_COLOR[priority] ?? 'default'}
      label={labelOf(ICT_PRIORITY_LABEL, priority)} />
  );
}

export function getDeviceStatusBadge(status: string) {
  return (
    <Chip size="small" variant="outlined" color={status === 'active' ? 'success' : 'default'}
      label={`Status: ${labelOf(ICT_DEVICE_STATUS_LABEL, status)}`} />
  );
}
