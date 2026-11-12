/**
 * Shared presentation for the feature 46 staff operations view: lifecycle
 * chips (text plus icon, never colour alone) and the truthful screen states
 * (loading, empty, error, denied, conflict, indeterminate, stale/offline,
 * expired window). Targets are at least 48 px (WCAG 2.2 AA, UX_SPEC).
 */
import type { ReactElement } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EditNoteIcon from '@mui/icons-material/EditNote';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import PauseCircleIcon from '@mui/icons-material/PauseCircle';
import ScheduleIcon from '@mui/icons-material/Schedule';
import TimerOffIcon from '@mui/icons-material/TimerOff';
import type { AlumniGuestState } from '@/lib/api/alumni-event-operations';
import type { AlumniOperationState, ClassifiedAlumniError } from './operation-state';
import { conflictVersions, describeAlumniError } from './operation-state';

export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

const CHIP: Record<AlumniGuestState, { label: string; icon: ReactElement; color: 'default' | 'success' | 'warning' | 'info' | 'error' }> = {
  requested: { label: 'Requested', icon: <HourglassEmptyIcon />, color: 'default' },
  capacity_held: { label: 'Held', icon: <PauseCircleIcon />, color: 'info' },
  registered: { label: 'Registered', icon: <CheckCircleIcon />, color: 'success' },
  reserved: { label: 'Reserved', icon: <CheckCircleIcon />, color: 'success' },
  waitlisted: { label: 'Waitlisted', icon: <ScheduleIcon />, color: 'warning' },
  cancelled: { label: 'Cancelled', icon: <CancelIcon />, color: 'default' },
  expired: { label: 'Expired', icon: <TimerOffIcon />, color: 'default' },
  corrected: { label: 'Corrected', icon: <EditNoteIcon />, color: 'info' },
};

export function ReservationStateChip({ state }: { state: string }) {
  const known = CHIP[state as AlumniGuestState];
  const config = known ?? { label: `Unknown state (${state})`, icon: <HourglassEmptyIcon />, color: 'default' as const };
  return (
    <Chip
      size="small"
      variant="outlined"
      color={config.color}
      icon={config.icon}
      label={config.label}
      data-state={state}
    />
  );
}

/** Opaque ids are shortened for display only; the full id stays in the title. */
export function ShortId({ id, prefix }: { id: string; prefix?: string }) {
  return (
    <Box component="span" title={id} sx={{ fontFamily: 'monospace' }}>
      {prefix ? `${prefix} ` : ''}
      {id.slice(0, 8)}
    </Box>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 4, justifyContent: 'center' }}>
      <CircularProgress size={28} aria-label={label} />
      <Typography>{label}</Typography>
    </Box>
  );
}

export function EmptyState({ title, cause }: { title: string; cause: string }) {
  return (
    <Box role="status" sx={{ textAlign: 'center', py: 5, color: 'text.secondary' }}>
      <Typography component="p" sx={{ fontWeight: 600 }}>{title}</Typography>
      <Typography component="p" variant="body2">{cause}</Typography>
    </Box>
  );
}

const SEVERITY: Record<AlumniOperationState, 'error' | 'warning' | 'info'> = {
  denied: 'info',
  not_found: 'warning',
  conflict: 'warning',
  indeterminate: 'warning',
  offline: 'warning',
  expired_window: 'info',
  refused: 'warning',
  rate_limited: 'warning',
  error: 'error',
};

const TITLE: Record<AlumniOperationState, string> = {
  denied: 'Not available',
  not_found: 'Not found',
  conflict: 'Changed by someone else',
  indeterminate: 'Checking status',
  offline: 'Offline',
  expired_window: 'Registration window closed',
  refused: 'Refused',
  rate_limited: 'Please wait',
  error: 'Could not load',
};

export interface OperationNoticeProps {
  error: ClassifiedAlumniError;
  /** Read failures: re-run the read. */
  onRetry?: () => void;
  /** Indeterminate writes: replay the SAME intent to learn the outcome. */
  onCheckStatus?: () => void;
  /** For 409 version conflicts: the version this screen used. */
  usedVersion?: number | null;
}

export function OperationNotice({ error, onRetry, onCheckStatus, usedVersion = null }: OperationNoticeProps) {
  const versions = conflictVersions(error, usedVersion);
  const action =
    error.state === 'indeterminate' && onCheckStatus ? (
      <Button color="inherit" onClick={onCheckStatus} sx={TARGET_SX}>Check status</Button>
    ) : onRetry && error.state !== 'denied' && error.state !== 'indeterminate' ? (
      <Button color="inherit" onClick={onRetry} sx={TARGET_SX}>Retry</Button>
    ) : undefined;
  return (
    <Alert severity={SEVERITY[error.state]} role="alert" action={action} data-operation-state={error.state}>
      <AlertTitle>{TITLE[error.state]}</AlertTitle>
      {describeAlumniError(error)}
      {versions && (versions.used !== null || versions.current !== null) && (
        <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
          {`Your version: ${versions.used ?? 'unknown'}. Current version: ${versions.current ?? 'unknown'}.`}
        </Box>
      )}
    </Alert>
  );
}
