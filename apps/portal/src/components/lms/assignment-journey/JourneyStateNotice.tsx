/**
 * Shared non-happy states for the Feature 64 staff surfaces: loading skeleton, empty,
 * error with retry, denied, disabled operation and the explicit online-only state (LB-18).
 * The kind is derived from the response `code` (classifyJourneyError), never the status.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AssignmentIcon from '@mui/icons-material/Assignment';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import LockIcon from '@mui/icons-material/Lock';
import BlockIcon from '@mui/icons-material/Block';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { classifyJourneyError, type JourneyErrorKind } from '@/hooks/queries/useLmsAssignmentJourney';

export function JourneyLoadingSkeleton({ rows = 4, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <Stack spacing={1} role="status" aria-live="polite" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={40} />
      ))}
    </Stack>
  );
}

export function JourneyEmptyState({ message, detail }: { message: string; detail?: string }) {
  return (
    <Box role="status" sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
      <AssignmentIcon aria-hidden sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
      <Typography variant="subtitle1" component="p">{message}</Typography>
      {detail && <Typography variant="body2" component="p">{detail}</Typography>}
    </Box>
  );
}

export function JourneyOfflineNotice() {
  return (
    <Alert severity="warning" icon={<WifiOffIcon aria-hidden />} role="status">
      <AlertTitle>You are offline</AlertTitle>
      This page works online only. Nothing is saved or queued while you are offline; reconnect and try again.
    </Alert>
  );
}

interface CopyOverride { denied?: string; notFound?: string; }

const KIND_COPY: Partial<Record<JourneyErrorKind, { title: string; body: string }>> = {
  denied: { title: 'Access denied', body: 'You are not assigned to this class.' },
  disabled: {
    title: 'Not available yet',
    body: 'This operation is not enabled for your school in the current release. Nothing was changed.',
  },
  notFound: { title: 'Not found', body: 'This item does not exist or you cannot see it.' },
  rateLimited: { title: 'Too many requests', body: 'Please wait a moment and try again.' },
  policyRequired: {
    title: 'Review rule required',
    body: 'Your school has not approved a review rule for this step yet.',
  },
  intentReused: {
    title: 'Request changed',
    body: 'This request differs from the one already sent. Reload the page before trying again.',
  },
};

interface JourneyErrorNoticeProps {
  error: unknown;
  onRetry?: () => void;
  copy?: CopyOverride;
  fallbackTitle?: string;
}

/** Renders the right state for an error; retry is offered only where retrying can help. */
export function JourneyErrorNotice({ error, onRetry, copy, fallbackTitle = 'Something went wrong' }: JourneyErrorNoticeProps) {
  const kind = classifyJourneyError(error);
  if (kind === 'offline') return <JourneyOfflineNotice />;
  const preset = KIND_COPY[kind];
  const body = (kind === 'denied' && copy?.denied) || (kind === 'notFound' && copy?.notFound) || preset?.body;
  const retryable = kind === 'unknown' || kind === 'rateLimited';
  const icon = kind === 'denied' ? <LockIcon aria-hidden /> : kind === 'disabled' ? <BlockIcon aria-hidden /> : <ErrorOutlineIcon aria-hidden />;
  return (
    <Alert
      severity={kind === 'disabled' || kind === 'policyRequired' ? 'info' : 'error'}
      icon={icon}
      role="alert"
      action={retryable && onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Retry</Button> : undefined}
    >
      <AlertTitle>{preset?.title ?? fallbackTitle}</AlertTitle>
      {body ?? 'Please try again. If this keeps happening, contact support.'}
    </Alert>
  );
}
