/**
 * Shared states of the progression screens (FR-007): loading (a skeleton that keeps the
 * layout), empty, offline banner (nothing queued), failure by kind with the request id as
 * the only reference, the "not enabled for this release" state shown as information, and
 * the notice for a held, unconfirmed request. Every state is said in words; colour is never
 * the only signal, and status changes are announced through live regions.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { OFFLINE_NOTICE, UNSAVED_INPUT_NOTICE } from '../progression-copy';
import type { ProgressionFailure, ProgressionFailureKind } from '../progression-errors';

/** Long references and names in any script wrap instead of being cut. */
export const WRAP_SX = { overflowWrap: 'anywhere', wordBreak: 'break-word' } as const;
/** WCAG 2.2 target size, UX_SPEC section 7: at least 48 x 48 CSS px. */
export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

type Severity = 'info' | 'warning' | 'error';
const SEVERITY: Record<ProgressionFailureKind, Severity> = {
  not_enabled: 'info',
  release_unavailable: 'warning',
  signed_out: 'warning',
  denied: 'warning',
  not_found: 'warning',
  conflict: 'warning',
  unprocessable: 'warning',
  invalid: 'warning',
  rate_limited: 'warning',
  offline: 'warning',
  unknown_outcome: 'error',
  error: 'error',
};

/** Kinds where trying again cannot help, so no retry button is offered. */
const NO_RETRY: ReadonlySet<ProgressionFailureKind> = new Set(['not_enabled', 'denied', 'signed_out', 'not_found']);

export function ProgressionOfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" role="status" data-state="offline" sx={{ mb: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      {OFFLINE_NOTICE} {UNSAVED_INPUT_NOTICE}
    </Alert>
  );
}

export function ProgressionLoading({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Box role="status" aria-live="polite" aria-busy="true" data-state="loading" sx={{ py: 2 }}>
      <Typography variant="body2" sx={{ mb: 1 }}>{label}</Typography>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} variant="rectangular" height={40} sx={{ mb: 1 }} aria-hidden="true" />
      ))}
    </Box>
  );
}

export function ProgressionEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Box role="status" data-state="empty" sx={{ py: 3 }}>
      <Typography variant="h6" component="p">{title}</Typography>
      {children ? <Typography color="text.secondary">{children}</Typography> : null}
    </Box>
  );
}

interface FailureViewProps {
  failure: ProgressionFailure;
  /** Reload for reads; resend of the same request for a held write. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Offered only for a held, unanswered write. */
  onDiscard?: () => void;
}

/** One failure, by kind, with the request id as the support reference. */
export function ProgressionFailureView({ failure, onRetry, retryLabel, onDiscard }: FailureViewProps) {
  const severity = SEVERITY[failure.kind];
  const canRetry = Boolean(onRetry) && !NO_RETRY.has(failure.kind);
  return (
    <Alert
      severity={severity}
      role={severity === 'info' ? 'status' : 'alert'}
      data-state={failure.kind}
      sx={{ my: 2 }}
    >
      <AlertTitle>{failure.title}</AlertTitle>
      <Typography variant="body2">{failure.detail}</Typography>
      {failure.requestId ? (
        <Typography variant="body2" sx={{ mt: 1, ...WRAP_SX }}>
          Request ID: {failure.requestId}
        </Typography>
      ) : failure.kind === 'error' || failure.kind === 'unknown_outcome' ? (
        <Typography variant="body2" sx={{ mt: 1 }}>No request ID was received.</Typography>
      ) : null}
      {canRetry || onDiscard ? (
        <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: 'wrap' }}>
          {canRetry ? (
            <Button variant="outlined" color="inherit" onClick={onRetry} sx={TARGET_SX}>
              {retryLabel ?? 'Try again'}
            </Button>
          ) : null}
          {onDiscard ? (
            <Button color="inherit" onClick={onDiscard} sx={TARGET_SX}>
              Discard this request
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </Alert>
  );
}

/** A failure on the screen's main read: a disabled operation hides the whole screen body. */
export function isScreenBlocking(failure: ProgressionFailure | null): boolean {
  return failure !== null && failure.kind !== 'conflict' && failure.kind !== 'invalid';
}

/** Explains a locked form: the held request is resent unchanged until the server answers. */
export function ProgressionHeldNotice() {
  return (
    <Typography variant="body2" role="status" sx={{ mt: 1 }}>
      The last request was not confirmed. The form is locked so that a retry sends exactly the
      same request under the same reference, so it cannot be applied twice. Discard it only
      after checking the history that it was not recorded.
    </Typography>
  );
}

/** Shown on every form: unsent input lives only on this screen. */
export function ProgressionUnsavedNotice() {
  return <Typography variant="body2" color="text.secondary">{UNSAVED_INPUT_NOTICE}</Typography>;
}

interface ActionFailureProps {
  action: { failure: ProgressionFailure | null; locked: boolean; retry: () => Promise<void>; discard: () => void };
  onReload?: () => void;
}

/** The failure block of a write form: held requests retry unchanged, conflicts reload. */
export function ProgressionActionFailure({ action, onReload }: ActionFailureProps) {
  if (!action.failure) return null;
  const retry = action.locked
    ? () => void action.retry()
    : action.failure.kind === 'conflict' ? onReload : undefined;
  return (
    <>
      <ProgressionFailureView
        failure={action.failure}
        onRetry={retry}
        retryLabel={action.locked ? 'Retry the same request' : 'Reload'}
        onDiscard={action.locked ? action.discard : undefined}
      />
      {action.locked ? <ProgressionHeldNotice /> : null}
    </>
  );
}
