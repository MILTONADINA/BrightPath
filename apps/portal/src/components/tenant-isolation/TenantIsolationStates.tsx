import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import InboxIcon from '@mui/icons-material/Inbox';
import { isNeutralDenial, type TenantIsolationError } from '@/lib/api/tenant-isolation-errors';

/**
 * Feature 37 Screen Requirements states, shared by audit search and report
 * views: loading skeleton; empty "No authorized records match"; typed error
 * with a next step (filters are owned by the caller and never reset here);
 * offline "You are offline; nothing was saved or exported"; denied neutral
 * with no existence hint. Tamper detection and elevation refusal render the
 * same neutral denial so they leak nothing (FR-003, FR-013).
 */
export const EMPTY_TEXT = 'No authorized records match';
export const OFFLINE_TEXT = 'You are offline; nothing was saved or exported';
export const DENIED_TEXT = 'This information is not available to you.';

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <Box aria-busy="true" aria-label="Loading" data-testid="state-loading" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rectangular" height={36} />
      ))}
    </Box>
  );
}

export function EmptyState() {
  return (
    <Box role="status" data-testid="state-empty" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 4, justifyContent: 'center', color: 'text.secondary' }}>
      <InboxIcon aria-hidden />
      <Typography>{EMPTY_TEXT}</Typography>
    </Box>
  );
}

export function OfflineState() {
  return (
    <Alert severity="warning" icon={<CloudOffIcon />} data-testid="state-offline" role="status">
      {OFFLINE_TEXT}
    </Alert>
  );
}

export function DeniedState() {
  return (
    <Alert severity="info" icon={<BlockIcon />} data-testid="state-denied" role="status">
      {DENIED_TEXT}
    </Alert>
  );
}

interface ErrorCopy {
  title: string;
  next: string;
  action: string;
}

function copyFor(error: TenantIsolationError): ErrorCopy {
  switch (error.kind) {
    case 'CURSOR_INVALID':
      return { title: 'This page is no longer valid for this search.', next: 'Start again from the first page; your filters are kept.', action: 'Start from first page' };
    case 'SNAPSHOT_EXPIRED':
      return { title: 'The snapshot expired or changed before every page was read. Nothing was exported.', next: 'Create a new snapshot and restart.', action: 'Restart with a new snapshot' };
    case 'INVALID_FILTER':
      return { title: 'One or more filters are not valid.', next: 'Check that IDs are complete and dates are valid, then search again; your filters are kept.', action: 'Search again' };
    case 'RATE_LIMITED':
      return { title: 'Too many requests in a short time.', next: error.retryAfterSeconds ? `Wait ${error.retryAfterSeconds} seconds, then retry.` : 'Wait a moment, then retry.', action: 'Retry' };
    case 'DISABLED':
      return { title: 'This view is not enabled.', next: 'Contact your administrator if you expected to use it.', action: 'Retry' };
    default:
      return { title: 'The request could not be completed.', next: 'Retry; your filters are kept.', action: 'Retry' };
  }
}

export interface RequestStateProps {
  error: TenantIsolationError;
  onAction: () => void;
}

/** Picks the neutral, offline or typed-error state for one failed request. */
export function RequestErrorState({ error, onAction }: RequestStateProps) {
  if (error.kind === 'OFFLINE') return <OfflineState />;
  if (isNeutralDenial(error.kind)) return <DeniedState />;
  const copy = copyFor(error);
  return (
    <Alert
      severity="error"
      data-testid={`state-error-${error.kind}`}
      action={
        <Button color="inherit" size="small" onClick={onAction}>
          {copy.action}
        </Button>
      }
    >
      <AlertTitle>{copy.title}</AlertTitle>
      {copy.next}
    </Alert>
  );
}
