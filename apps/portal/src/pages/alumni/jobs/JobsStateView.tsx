import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import SyncProblemIcon from '@mui/icons-material/SyncProblem';
import type { AlumniJobsError } from './jobs-errors';

/**
 * Distinct section states for the Jobs screens (spec Screen Requirements):
 * loading, empty, error, denied (absent: renders nothing), offline
 * (connected-only) and conflict. Every state is text plus an icon, never
 * colour alone.
 */
export type JobsSectionState =
  | { kind: 'loading'; label: string }
  | { kind: 'empty'; message: string }
  | { kind: 'offline' }
  | { kind: 'absent' }
  | { kind: 'conflict'; message: string; onRetry?: () => void }
  | { kind: 'error'; error: AlumniJobsError; onRetry?: () => void };

const TARGET = { minHeight: 48, minWidth: 48 } as const;

export const OFFLINE_COPY =
  'You are offline. Jobs need a connection, and nothing is saved on this device. Reconnect to continue.';

export function JobsStateView({ state }: { state: JobsSectionState }) {
  switch (state.kind) {
    case 'absent':
      return null;
    case 'loading':
      return (
        <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 3 }}>
          <CircularProgress size={24} aria-hidden />
          <Typography>{state.label}</Typography>
        </Box>
      );
    case 'empty':
      return (
        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 3 }}>
          <InboxOutlinedIcon aria-hidden />
          <Typography>{state.message}</Typography>
        </Box>
      );
    case 'offline':
      return (
        <Alert severity="warning" icon={<CloudOffOutlinedIcon />} role="status">
          {OFFLINE_COPY}
        </Alert>
      );
    case 'conflict':
      return (
        <Alert
          severity="warning"
          icon={<SyncProblemIcon />}
          role="alert"
          action={
            state.onRetry ? (
              <Button color="inherit" onClick={state.onRetry} sx={TARGET}>
                Reload
              </Button>
            ) : undefined
          }
        >
          {state.message}
        </Alert>
      );
    case 'error':
      return <JobsErrorAlert error={state.error} onRetry={state.onRetry} />;
    default:
      return null;
  }
}

export function JobsErrorAlert({
  error,
  onRetry,
}: {
  error: AlumniJobsError;
  onRetry?: () => void;
}) {
  if (error.kind === 'absent') return null;
  const isConflict = error.kind === 'conflict';
  return (
    <Alert
      severity={isConflict ? 'warning' : 'error'}
      icon={isConflict ? <SyncProblemIcon /> : <ErrorOutlineIcon />}
      role="alert"
      data-error-code={error.code ?? undefined}
      action={
        onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={TARGET}>
            Try again
          </Button>
        ) : undefined
      }
    >
      {error.message}
      {error.code ? (
        <Typography component="span" variant="caption" sx={{ display: 'block', mt: 0.5 }}>
          Reference: {error.code}
        </Typography>
      ) : null}
    </Alert>
  );
}

export const JOBS_TARGET_SX = TARGET;
