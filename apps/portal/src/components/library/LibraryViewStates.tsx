/**
 * FR-006 shared screen states for the library staff views (feature 23, UX
 * Content section): loading, partial, error with request id, offline, stale,
 * denied, conflict and success. Status is always text plus an icon, never colour
 * alone; status and conflict messages live in ARIA live regions.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { visuallyHidden } from '@mui/utils';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HistoryIcon from '@mui/icons-material/History';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import ReplayIcon from '@mui/icons-material/Replay';
import SyncProblemIcon from '@mui/icons-material/SyncProblem';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import type { LibraryFailure } from '@/lib/api/library/library-request';
import { LIBRARY_TARGET_SX } from './LibraryViewStates.helpers';

/** UX_SPEC section 7: every action target is at least 48 x 48 CSS px. */

export function LibraryOfflineBanner() {
  return (
    <Alert severity="warning" role="status" icon={<WifiOffIcon aria-hidden="true" />}>
      You are offline. Nothing is saved or queued. Reconnect before you make changes.
    </Alert>
  );
}

export function LibraryLoadingRows({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-busy="true" sx={{ display: 'grid', gap: 1 }}>
      <Typography sx={visuallyHidden}>{label}</Typography>
      <Skeleton variant="rectangular" height={48} aria-hidden="true" />
      <Skeleton variant="rectangular" height={48} aria-hidden="true" />
      <Skeleton variant="rectangular" height={48} aria-hidden="true" />
    </Box>
  );
}

export function LibraryDeniedAlert() {
  return (
    <Alert severity="error" role="alert" icon={<LockOutlinedIcon aria-hidden="true" />}>
      <AlertTitle>Access denied</AlertTitle>
      You do not have access to this part of the library, or it is not turned on for your
      school. Ask your school administrator if you need it.
    </Alert>
  );
}

function RequestIdLine({ requestId }: { requestId: string | null }) {
  return (
    <Typography component="span" variant="body2" sx={{ display: 'block' }}>
      {requestId ? `Request ID: ${requestId}` : 'No request ID was returned.'}
    </Typography>
  );
}

export function LibraryLoadError(props: {
  title: string;
  requestId: string | null;
  onRetry: () => void;
}) {
  return (
    <Alert
      severity="error"
      role="alert"
      icon={<ErrorOutlineIcon aria-hidden="true" />}
      action={
        <Button color="inherit" sx={LIBRARY_TARGET_SX} onClick={props.onRetry}>
          Try again
        </Button>
      }
    >
      <AlertTitle>{props.title}</AlertTitle>
      <RequestIdLine requestId={props.requestId} />
    </Alert>
  );
}

export function LibraryStaleNotice({ onReload }: { onReload: () => void }) {
  return (
    <Alert
      severity="warning"
      role="status"
      icon={<HistoryIcon aria-hidden="true" />}
      action={
        <Button color="inherit" sx={LIBRARY_TARGET_SX} onClick={onReload}>
          Reload
        </Button>
      }
    >
      Showing the last list we loaded. It may be out of date.
    </Alert>
  );
}

export function LibraryNote({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
      <InfoOutlinedIcon fontSize="small" aria-hidden="true" sx={{ mt: 0.25 }} />
      <Typography variant="body2">{children}</Typography>
    </Box>
  );
}

export function LibraryNotAvailable({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Alert severity="info" icon={<InfoOutlinedIcon aria-hidden="true" />}>
      <AlertTitle>{title}</AlertTitle>
      {children}
    </Alert>
  );
}

export type LibraryOutcomeTone = 'success' | 'conflict' | 'stale' | 'replay' | 'error';

const TONE = {
  success: { severity: 'success', Icon: CheckCircleOutlineIcon, role: 'status' },
  replay: { severity: 'info', Icon: ReplayIcon, role: 'status' },
  stale: { severity: 'warning', Icon: SyncProblemIcon, role: 'alert' },
  conflict: { severity: 'warning', Icon: SyncProblemIcon, role: 'alert' },
  error: { severity: 'error', Icon: ErrorOutlineIcon, role: 'alert' },
} as const;

export function LibraryOutcome(props: {
  tone: LibraryOutcomeTone;
  title: string;
  children?: ReactNode;
}) {
  const tone = TONE[props.tone];
  return (
    <Alert
      severity={tone.severity}
      role={tone.role}
      aria-live={tone.role === 'alert' ? 'assertive' : 'polite'}
      icon={<tone.Icon aria-hidden="true" />}
    >
      <AlertTitle>{props.title}</AlertTitle>
      {props.children}
    </Alert>
  );
}

export interface LibraryFailureCopy {
  /** Shown for a 409 conflict; required because each view words it differently. */
  conflict: string;
  /** Shown for STALE_VERSION; defaults to the generic reload message. */
  stale?: string;
  /** Shown for a coded business refusal (422 and similar). */
  rejected?: string;
  notFound?: string;
}

/** One mutation failure, worded for the view. Denied is a distinct state. */
export function LibraryFailureMessage(props: {
  failure: LibraryFailure;
  copy: LibraryFailureCopy;
}) {
  const { failure, copy } = props;
  switch (failure.kind) {
    case 'denied':
      return <LibraryDeniedAlert />;
    case 'offline':
      return (
        <LibraryOutcome tone="error" title="Not sent">
          You are offline. Nothing was saved or queued.
        </LibraryOutcome>
      );
    case 'unknown_outcome':
      return (
        <LibraryOutcome tone="error" title="We could not confirm this">
          The connection dropped before the server answered. Try again: the same request
          will not be recorded twice.
        </LibraryOutcome>
      );
    case 'conflict':
      return <LibraryOutcome tone="conflict" title="Conflict">{copy.conflict}</LibraryOutcome>;
    case 'stale':
      return (
        <LibraryOutcome tone="stale" title="Out of date">
          {copy.stale ?? 'This record changed since you loaded it. Reload and try again.'}
        </LibraryOutcome>
      );
    case 'not_found':
      return (
        <LibraryOutcome tone="error" title="Not found">
          {copy.notFound ?? 'We could not find that record in your school. Check it and try again.'}
        </LibraryOutcome>
      );
    case 'invalid':
      return (
        <LibraryOutcome tone="error" title="Check the form">
          Some details are missing or not in the expected format. Check them and try again.
        </LibraryOutcome>
      );
    case 'rejected':
      return (
        <LibraryOutcome tone="error" title="Not allowed by school policy">
          {copy.rejected ?? 'The school policy does not allow this. Nothing was changed.'}
          <RequestIdLine requestId={failure.requestId} />
        </LibraryOutcome>
      );
    default:
      return (
        <LibraryOutcome tone="error" title="Something went wrong">
          Nothing was changed. Try again.
          <RequestIdLine requestId={failure.requestId} />
        </LibraryOutcome>
      );
  }
}

// The library pages (outside this change's lane) still import the target style from
// here; new code imports it from ./LibraryViewStates.helpers.
export { LIBRARY_TARGET_SX } from "./LibraryViewStates.helpers";
