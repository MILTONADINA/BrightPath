/**
 * Shared admissions page states: online-only notice, loading, empty, error with
 * retry, denied, and the outcome of one mutation. Every status has visible text
 * (never colour alone) and async outcomes are announced through live regions.
 */
import { useEffect, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ADMISSIONS_MESSAGES } from './admissions-messages';
import type { AdmissionsErrorInfo } from './admissions-errors';
import type { AdmissionsIntentStatus } from './useAdmissionsIntent';

const TARGET = { minHeight: 48, minWidth: 48 } as const;

export function useOnline(): boolean {
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export function OnlineOnlyNotice() {
  const online = useOnline();
  return online ? (
    <Alert severity="info" variant="outlined" role="note" sx={{ mb: 2 }}>
      {ADMISSIONS_MESSAGES.onlineNotice}
    </Alert>
  ) : (
    <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
      {ADMISSIONS_MESSAGES.onlineOnly}
    </Alert>
  );
}

export function LoadingState({ label = ADMISSIONS_MESSAGES.loading }: { label?: string }) {
  return (
    <Stack direction="row" spacing={2} alignItems="center" role="status" aria-live="polite" sx={{ py: 4 }}>
      <CircularProgress size={24} aria-hidden />
      <Typography>{label}</Typography>
    </Stack>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <Box role="status" sx={{ py: 4, textAlign: 'center' }}>
      <Typography variant="h6" component="p">{message}</Typography>
    </Box>
  );
}

export function ErrorState({ error, onRetry }: { error: AdmissionsErrorInfo | null; onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={<Button color="inherit" onClick={onRetry} sx={TARGET}>{ADMISSIONS_MESSAGES.retry}</Button>}
    >
      {ADMISSIONS_MESSAGES.loadFailed}
      {error?.code ? <Typography variant="caption" component="p">Support reference: {error.code}</Typography> : null}
    </Alert>
  );
}

export function DeniedState() {
  return (
    <Alert severity="warning" role="alert" data-testid="admissions-denied">
      {ADMISSIONS_MESSAGES.denied}
    </Alert>
  );
}

export function NoSchoolState() {
  return <Alert severity="warning" role="alert">{ADMISSIONS_MESSAGES.noSchool}</Alert>;
}

/** Renders one read's loading/error/denied state, or its children when ready. */
export function ReadGate({
  status, error, onRetry, children,
}: {
  status: 'loading' | 'ready' | 'error' | 'denied';
  error: AdmissionsErrorInfo | null;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (status === 'loading') return <LoadingState />;
  if (status === 'denied') return <DeniedState />;
  if (status === 'error') return <ErrorState error={error} onRetry={onRetry} />;
  return <>{children}</>;
}

/** Outcome of a mutation: saved, refused (with reason), or not confirmed (same-intent retry). */
export function MutationOutcome({
  status, error, successText = ADMISSIONS_MESSAGES.saved, overrideMessage, onRetry, onDiscard,
}: {
  status: AdmissionsIntentStatus;
  error: AdmissionsErrorInfo | null;
  successText?: ReactNode;
  overrideMessage?: string | null;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  return (
    <Box aria-live="polite" sx={{ mt: 2 }}>
      {status === 'succeeded' ? <Alert severity="success">{successText}</Alert> : null}
      {status === 'failed' && error ? (
        <Alert severity="error" role="alert">
          {overrideMessage ?? error.message}
          {error.code ? <Typography variant="caption" component="p">Support reference: {error.code}</Typography> : null}
        </Alert>
      ) : null}
      {status === 'unconfirmed' && error ? (
        <Alert
          severity="warning"
          role="alert"
          action={
            <Stack direction="row" spacing={1}>
              <Button color="inherit" onClick={onRetry} sx={TARGET}>{ADMISSIONS_MESSAGES.retrySame}</Button>
              <Button color="inherit" onClick={onDiscard} sx={TARGET}>{ADMISSIONS_MESSAGES.discard}</Button>
            </Stack>
          }
        >
          {error.message}
        </Alert>
      ) : null}
    </Box>
  );
}

export const admissionsTargetSx = TARGET;
