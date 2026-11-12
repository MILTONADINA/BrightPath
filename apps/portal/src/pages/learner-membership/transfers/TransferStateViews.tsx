/**
 * Shared states of the transfer screens: loading, empty, offline (nothing queued), denied,
 * conflict, not found, error with request id, and the distinct "not enabled for this release"
 * state. External transfer is disabled by owner decision O-22-2, so "not enabled" is the
 * normal answer and is shown as information, not as a fault.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { TransferFailure, TransferFailureKind } from '@/lib/api/learner-membership/transfers';

export const TRANSFER_OFFLINE_COPY =
  'You are offline. Nothing is saved or queued on this device. Reconnect, then try again.';
export const TRANSFER_UNSAVED_COPY =
  'Input that has not been saved is lost if this tab or device is closed.';

const COPY: Record<TransferFailureKind, { title: string; body: string; severity: 'info' | 'warning' | 'error' }> = {
  disabled: {
    title: 'Not enabled for this release',
    body: 'External transfer is not enabled for this release. No transfer record was read or changed.',
    severity: 'info',
  },
  denied: {
    title: 'Access denied',
    body: 'You do not have access to this transfer operation.',
    severity: 'warning',
  },
  conflict: {
    title: 'This transfer changed',
    body: 'The request does not match the current state of the transfer. Reload to see the current stage, then try again.',
    severity: 'warning',
  },
  not_found: {
    title: 'Transfer not found',
    body: 'No transfer with this reference is available to you.',
    severity: 'warning',
  },
  refused: {
    title: 'The request was refused',
    body: 'The recipient confirmation, basis, expiry and download warning must all be confirmed, and every field must be in the approved packet.',
    severity: 'warning',
  },
  unavailable: {
    title: 'Temporarily unavailable',
    body: 'The release authority could not be reached. Nothing was changed. Try again later.',
    severity: 'warning',
  },
  offline: { title: 'You are offline', body: TRANSFER_OFFLINE_COPY, severity: 'warning' },
  no_response: {
    title: 'No answer from the server',
    body: 'The request may or may not have been recorded. Retry sends the same request again; it cannot be applied twice.',
    severity: 'error',
  },
  error: {
    title: 'Something went wrong',
    body: 'The request could not be completed.',
    severity: 'error',
  },
};

/** Long references and names in any script wrap instead of being cut. */
export const WRAP_ANYWHERE_SX = { overflowWrap: 'anywhere', wordBreak: 'break-word' } as const;

export function TransferOfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" role="status" sx={{ mb: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      {TRANSFER_OFFLINE_COPY} {TRANSFER_UNSAVED_COPY}
    </Alert>
  );
}

export function TransferLoading({ label }: { label: string }) {
  return (
    <Stack direction="row" spacing={2} role="status" aria-live="polite" sx={{ alignItems: 'center', py: 4 }}>
      <CircularProgress size={24} aria-hidden="true" />
      <Typography>{label}</Typography>
    </Stack>
  );
}

export function TransferEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Box role="status" sx={{ py: 4 }}>
      <Typography variant="h6" component="p">{title}</Typography>
      {children ? <Typography color="text.secondary">{children}</Typography> : null}
    </Box>
  );
}

interface TransferFailureViewProps {
  failure: TransferFailure;
  /** Reload for reads; resend of the same request for a held mutation. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Offered only for a held, unanswered mutation. */
  onDiscard?: () => void;
}

/** One failure, by kind, with the request id as the support reference. */
export function TransferFailureView({ failure, onRetry, retryLabel, onDiscard }: TransferFailureViewProps) {
  const copy = COPY[failure.kind];
  const canRetry = Boolean(onRetry) && failure.kind !== 'disabled' && failure.kind !== 'denied';
  return (
    <Alert
      severity={copy.severity}
      role={copy.severity === 'info' ? 'status' : 'alert'}
      data-failure-kind={failure.kind}
      sx={{ my: 2 }}
    >
      <AlertTitle>{copy.title}</AlertTitle>
      <Typography variant="body2">{copy.body}</Typography>
      {failure.requestId ? (
        <Typography variant="body2" sx={{ mt: 1, ...WRAP_ANYWHERE_SX }}>
          Request ID: {failure.requestId}
        </Typography>
      ) : null}
      {failure.code && failure.kind === 'error' ? (
        <Typography variant="body2" sx={WRAP_ANYWHERE_SX}>Reference: {failure.code}</Typography>
      ) : null}
      {canRetry || onDiscard ? (
        <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: 'wrap' }}>
          {canRetry ? (
            <Button size="small" variant="outlined" color="inherit" onClick={onRetry}>
              {retryLabel ?? 'Try again'}
            </Button>
          ) : null}
          {onDiscard ? (
            <Button size="small" color="inherit" onClick={onDiscard}>
              Discard this request
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </Alert>
  );
}

/** Explains a locked form: the held request is resent unchanged until the server answers. */
export function TransferHeldRequestNotice() {
  return (
    <Typography variant="body2" role="status" sx={{ mt: 1 }}>
      The last request was not confirmed. The form is locked so that a retry sends exactly the
      same request. Discard it only after checking the transfer that it was not recorded.
    </Typography>
  );
}
