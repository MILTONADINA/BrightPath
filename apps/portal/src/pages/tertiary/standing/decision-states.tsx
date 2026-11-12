/**
 * Shared states for the standing and recognition decision pages (feature 90 Screen
 * Requirements "States"): skeleton, empty, error + retry, denied, conflict, online-only.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { classifyDecisionError } from '@/lib/api/academic-decisions';

export function DecisionSkeleton({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-label={label} sx={{ display: 'grid', gap: 1 }}>
      <Skeleton variant="text" width="40%" />
      <Skeleton variant="rectangular" height={56} />
      <Skeleton variant="rectangular" height={56} />
    </Box>
  );
}

export function DecisionEmpty({ title, body }: { title: string; body: string }) {
  return (
    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
      <Typography component="p" sx={{ fontWeight: 600 }}>{title}</Typography>
      <Typography component="p" variant="body2" sx={{ mt: 0.5 }}>{body}</Typography>
    </Box>
  );
}

/** Decisions and appeal outcomes need a live connection; nothing is queued offline. */
export function OnlineOnlyNotice({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" role="status">
      <AlertTitle>You are offline</AlertTitle>
      Decisions, appeal outcomes and recognition checks are online-only. Nothing is saved
      or queued until you reconnect.
    </Alert>
  );
}

export function DecisionErrorNotice({
  error,
  onRetry,
  onReload,
}: {
  error: unknown;
  onRetry?: () => void;
  onReload?: () => void;
}) {
  const classified = classifyDecisionError(error);
  switch (classified.kind) {
    case 'denied':
      return (
        <Alert severity="error" data-testid="decision-denied">
          <AlertTitle>Access denied</AlertTitle>
          You do not hold a current authority to perform this action for this learner.
        </Alert>
      );
    case 'conflict':
      return (
        <Alert
          severity="warning"
          data-testid="decision-conflict"
          action={onReload ? <Button color="inherit" size="small" onClick={onReload}>Reload</Button> : undefined}
        >
          <AlertTitle>Conflict</AlertTitle>
          This record changed or the request was already used with different values.
          Reload to see the current decision before trying again.
        </Alert>
      );
    case 'disabled':
      return (
        <Alert severity="info" data-testid="decision-disabled">
          <AlertTitle>Not available</AlertTitle>
          This operation is not enabled in the current release profile.
        </Alert>
      );
    case 'offline':
      return (
        <Alert
          severity="warning"
          data-testid="decision-offline"
          action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Retry</Button> : undefined}
        >
          <AlertTitle>No connection</AlertTitle>
          The server could not be reached. Retrying reuses the same request, so it cannot
          record the decision twice.
        </Alert>
      );
    case 'invalid':
      return (
        <Alert severity="error" data-testid="decision-invalid">
          <AlertTitle>Not accepted</AlertTitle>
          {classified.message ?? 'The server rejected this request.'}
          {classified.code ? ` (${classified.code})` : ''}
        </Alert>
      );
    default:
      return (
        <Alert
          severity="error"
          data-testid="decision-error"
          action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Retry</Button> : undefined}
        >
          <AlertTitle>Something went wrong</AlertTitle>
          {classified.code ? `Error ${classified.code}. ` : ''}Please try again.
        </Alert>
      );
  }
}
