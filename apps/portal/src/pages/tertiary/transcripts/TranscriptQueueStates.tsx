/**
 * Queue states (feature 90 Screen Requirements, States): loading skeleton, empty,
 * error with retry, denied, conflict (reload), not configured and online-only.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import DescriptionIcon from '@mui/icons-material/Description';
import type { TranscriptErrorInfo } from './transcript-errors';

export function TranscriptQueueSkeleton() {
  return (
    <Box aria-busy="true" aria-label="Loading transcript requests" data-testid="transcript-queue-skeleton">
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} variant="rounded" height={96} sx={{ mb: 2 }} />
      ))}
    </Box>
  );
}

export function TranscriptQueueEmpty() {
  return (
    <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }} data-testid="transcript-queue-empty">
      <DescriptionIcon sx={{ height: 48, width: 48, mb: 2, opacity: 0.3 }} aria-hidden />
      <Typography>No transcript requests</Typography>
    </Box>
  );
}

const TITLES: Record<TranscriptErrorInfo['kind'], string> = {
  denied: 'Access denied',
  conflict: 'This request changed',
  not_configured: 'Not configured',
  not_found: 'Not found',
  expired: 'Retrieval window closed',
  offline: 'You are offline',
  invalid: 'Not accepted',
  unconfirmed: 'Not confirmed',
  error: 'Could not load transcript requests',
};

interface ErrorProps {
  error: TranscriptErrorInfo;
  onRetry?: () => void;
}

/** One state box for every failure kind; conflict offers reload, error offers retry. */
export function TranscriptStateAlert({ error, onRetry }: ErrorProps) {
  const severity = error.kind === 'denied' || error.kind === 'error' ? 'error' : 'warning';
  const action =
    onRetry && (error.kind === 'conflict' || error.kind === 'error' || error.kind === 'offline') ? (
      <Button color="inherit" size="small" onClick={onRetry}>
        {error.kind === 'conflict' ? 'Reload' : 'Retry'}
      </Button>
    ) : undefined;
  return (
    <Alert severity={severity} action={action} role="alert" data-testid={`transcript-state-${error.kind}`}>
      <AlertTitle>{TITLES[error.kind]}</AlertTitle>
      {error.message}
    </Alert>
  );
}

export function TranscriptOnlineOnlyNotice({ isOnline }: { isOnline: boolean }) {
  if (isOnline) return null;
  return (
    <Alert severity="warning" role="status" data-testid="transcript-online-only">
      <AlertTitle>Online only</AlertTitle>
      Issuing, labelling, recording delivery and downloading transcripts need a connection. Nothing is
      queued while you are offline.
    </Alert>
  );
}
