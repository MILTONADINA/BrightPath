/**
 * Inline outcome of a contribution write (feature 44): offline, indeterminate
 * (reconcile action only, never a repeat button), 409 conflict banner with
 * BOTH versions announced in a live region, and stable-code refusals.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { ContributionFailure } from '@/lib/api/alumni-contribution-errors';
import { failureMessage, stateLabel } from './contribution-labels';

export interface ContributionVersionView {
  state: string;
  /** Acceptance version number; 0 before the first acceptance. */
  version: number | null;
}

export function ContributionConflictBanner({
  family,
  yours,
  current,
  message,
}: {
  family: string;
  yours: ContributionVersionView;
  current: ContributionVersionView | null;
  message: string;
}) {
  const describe = (view: ContributionVersionView) =>
    `${stateLabel(family, view.state)}${view.version !== null ? `, version ${view.version}` : ''}`;
  return (
    <Alert severity="warning" role="alert" aria-live="assertive" data-testid="contribution-conflict">
      <AlertTitle>Conflict: this record changed</AlertTitle>
      <Typography variant="body2">{message}</Typography>
      <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5 }}>
        <li>
          <Typography variant="body2">Your version: {describe(yours)}</Typography>
        </li>
        <li>
          <Typography variant="body2">
            Current version: {current ? describe(current) : 'loading the current version…'}
          </Typography>
        </li>
      </Box>
      <Typography variant="body2" sx={{ mt: 1 }}>
        Nothing was changed by your request. Review the current version before deciding again.
      </Typography>
    </Alert>
  );
}

export function ContributionDialogFeedback({
  failure,
  indeterminate,
  onReconcile,
  reconciling,
  conflict,
}: {
  failure: ContributionFailure | null;
  indeterminate: boolean;
  onReconcile: () => void;
  reconciling: boolean;
  conflict?: { family: string; yours: ContributionVersionView; current: ContributionVersionView | null };
}) {
  if (!failure) return null;
  const message = failureMessage(failure);
  if (indeterminate) {
    return (
      <Alert
        severity="warning"
        role="status"
        data-testid="contribution-indeterminate"
        action={
          <Button
            color="inherit"
            onClick={onReconcile}
            disabled={reconciling}
            sx={{ minHeight: 48, minWidth: 48 }}
          >
            {reconciling ? 'Checking…' : 'Check status'}
          </Button>
        }
      >
        <AlertTitle>Checking whether this was saved</AlertTitle>
        {message} Checking resends the same request, so it cannot be recorded twice.
      </Alert>
    );
  }
  if (failure.kind === 'conflict' && conflict) {
    return <ContributionConflictBanner {...conflict} message={message} />;
  }
  return (
    <Alert
      severity={failure.kind === 'offline' ? 'info' : 'error'}
      role="alert"
      data-testid={`contribution-failure-${failure.kind}`}
      data-code={failure.code}
    >
      {message}
    </Alert>
  );
}
