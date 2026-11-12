/**
 * Distinct loading / offline / denied / disabled / error / empty states for
 * feature-49 staff screens. Each state has its own text and role so a denial
 * is never shown as an outage and an outage is never shown as "none".
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { OFFLINE_COPY } from './international-labels';

export type InternationalViewState =
  | 'loading'
  | 'offline'
  | 'denied'
  | 'disabled'
  | 'not_admitted'
  | 'error'
  | 'empty';

interface Props {
  state: InternationalViewState;
  /** Subject noun for the copy, e.g. "journey evidence". */
  subject: string;
  onRetry?: () => void;
}

const TARGET = { minHeight: 44, minWidth: 44 };

export function InternationalStatePanel({ state, subject, onRetry }: Props) {
  if (state === 'loading') {
    return (
      <Box
        role="status"
        aria-live="polite"
        data-testid="state-loading"
        sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 6, justifyContent: 'center' }}
      >
        <CircularProgress size={28} aria-hidden />
        <Typography>Loading {subject}…</Typography>
      </Box>
    );
  }
  if (state === 'offline') {
    return (
      <Alert severity="warning" data-testid="state-offline" role="status">
        <AlertTitle>Offline</AlertTitle>
        {OFFLINE_COPY}
      </Alert>
    );
  }
  if (state === 'denied') {
    return (
      <Alert severity="error" data-testid="state-denied" role="alert">
        <AlertTitle>Access denied</AlertTitle>
        You do not have permission to view {subject} for this school.
      </Alert>
    );
  }
  if (state === 'disabled') {
    return (
      <Alert severity="info" data-testid="state-disabled" role="status">
        <AlertTitle>Not enabled</AlertTitle>
        This operation is not enabled in the approved release profile.
      </Alert>
    );
  }
  if (state === 'not_admitted') {
    return (
      <Alert severity="info" data-testid="state-not-admitted" role="status">
        <AlertTitle>Journey not admitted</AlertTitle>
        This alumni journey is not admitted in the approved release profile.
      </Alert>
    );
  }
  if (state === 'error') {
    return (
      <Alert
        severity="error"
        data-testid="state-error"
        role="alert"
        action={
          onRetry ? (
            <Button color="inherit" size="small" onClick={onRetry} sx={TARGET}>
              Retry
            </Button>
          ) : undefined
        }
      >
        <AlertTitle>Could not load {subject}</AlertTitle>
        The server did not answer. Nothing was changed.
      </Alert>
    );
  }
  return (
    <Box data-testid="state-empty" role="status" sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
      <Typography>No {subject} records for this school.</Typography>
    </Box>
  );
}
