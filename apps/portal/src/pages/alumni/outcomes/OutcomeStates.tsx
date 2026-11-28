/**
 * Shared scope and state rendering for the feature-49 alumni outcome screens.
 * Loading, empty, error, offline and denied are distinct states (Screen
 * Requirements); the portal keeps no local copy of any outcome, so the
 * offline state says nothing was saved locally (LB-18: online-only).
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import {
  classifyAlumniOutcomesError,
} from '@/lib/api/alumni-outcomes';
import { stateForError } from './OutcomeStates.helpers';

/** Roles the backend admits on every alumni-outcomes route (presentation only). */

export interface OutcomeScope {
  orgId: string | null;
  isAdmin: boolean;
  isOnline: boolean;
}

export type OutcomeViewState = 'loading' | 'empty' | 'error' | 'offline' | 'denied' | 'disabled' | 'no-scope';

const COPY: Record<Exclude<OutcomeViewState, 'loading'>, { severity: 'info' | 'warning' | 'error'; title: string; body: string }> = {
  empty: { severity: 'info', title: 'Nothing to show yet', body: 'No data has been reported for this view.' },
  error: { severity: 'error', title: 'This view could not be loaded', body: 'The server did not return a result. No figure is shown in its place.' },
  offline: { severity: 'warning', title: 'You are offline', body: 'Outcome reports need a connection. Nothing is saved locally, and no earlier copy is shown.' },
  denied: { severity: 'warning', title: 'You do not have access', body: 'Your role does not hold the permission this view needs. Ask a school administrator.' },
  disabled: { severity: 'info', title: 'Not available in this release', body: 'This operation is not enabled for your school yet.' },
  'no-scope': { severity: 'warning', title: 'No school selected', body: 'Choose a school before viewing alumni outcomes.' },
};

export function OutcomeStateNotice({
  state,
  label,
  onRetry,
}: {
  state: OutcomeViewState;
  label: string;
  onRetry?: () => void;
}) {
  if (state === 'loading') {
    return (
      <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 2 }}>
        <CircularProgress size={20} aria-hidden />
        <Typography variant="body2">Loading {label}…</Typography>
      </Box>
    );
  }
  const copy = COPY[state];
  const retry = onRetry && (state === 'error' || state === 'offline');
  return (
    <Alert
      severity={copy.severity}
      role={copy.severity === 'error' ? 'alert' : 'status'}
      data-state={state}
      action={retry ? <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 32 }}>Retry</Button> : undefined}
    >
      <AlertTitle>{copy.title}</AlertTitle>
      {copy.body}
    </Alert>
  );
}

/** One-call helper: render the state for a failed query. */
export function OutcomeErrorNotice({ error, label, onRetry }: { error: unknown; label: string; onRetry?: () => void }) {
  return <OutcomeStateNotice state={stateForError(classifyAlumniOutcomesError(error))} label={label} onRetry={onRetry} />;
}
