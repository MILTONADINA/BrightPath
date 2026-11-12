/**
 * Shared screen states for the boarding transition screens: loading, empty,
 * error with retry, denied (indistinguishable from not found), unavailable,
 * offline and the physical-safeguarding notice. MUI v7 only; every state is
 * text, never colour alone.
 */

import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { isDeniedRead, isUnavailableRead } from '@/lib/api/boarding/intent';
import { BOARDING_COPY } from './messages';

export function LoadingState({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 3 }}>
      <CircularProgress size={24} aria-hidden />
      <Typography variant="body2">{label}</Typography>
    </Box>
  );
}

export function EmptyListState({ title, body }: { title: string; body?: string }) {
  return (
    <Box role="status" sx={{ py: 4, textAlign: 'center' }}>
      <Typography variant="subtitle1" component="p">
        {title}
      </Typography>
      {body && (
        <Typography variant="body2" color="text.secondary">
          {body}
        </Typography>
      )}
    </Box>
  );
}

export function LoadErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 48 }}>
          Retry
        </Button>
      }
    >
      {BOARDING_COPY.loadFailed}
    </Alert>
  );
}

/** One state for "no access" and "not found", so existence is never revealed. */
export function DeniedState() {
  return (
    <Alert severity="info" role="status" data-testid="boarding-denied">
      {BOARDING_COPY.denied}
    </Alert>
  );
}

export function UnavailableState() {
  return (
    <Alert severity="info" role="status" data-testid="boarding-unavailable">
      {BOARDING_COPY.unavailable}
    </Alert>
  );
}

export function OfflineNotice() {
  return (
    <Alert severity="warning" role="alert" data-testid="boarding-offline">
      {BOARDING_COPY.onlineOnly}
    </Alert>
  );
}

export function ProcedureNotice() {
  return (
    <Alert severity="info" sx={{ mb: 2 }} data-testid="boarding-procedure-notice">
      {BOARDING_COPY.physicalProcedure}
    </Alert>
  );
}

interface QueryLike {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/**
 * Renders the non-data states of a read, or `children` once it has data.
 * A denied or not-found read renders the single denied state.
 */
export function QueryStates({
  query,
  loadingLabel,
  isEmpty,
  empty,
  children,
}: {
  query: QueryLike;
  loadingLabel: string;
  isEmpty?: boolean;
  empty?: ReactNode;
  children: ReactNode;
}) {
  if (query.isPending) return <LoadingState label={loadingLabel} />;
  if (query.isError) {
    if (isDeniedRead(query.error)) return <DeniedState />;
    if (isUnavailableRead(query.error)) return <UnavailableState />;
    return <LoadErrorState onRetry={() => void query.refetch()} />;
  }
  if (isEmpty) return <>{empty}</>;
  return <>{children}</>;
}
