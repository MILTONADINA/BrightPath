import { Alert, Button, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import type { FirstRunRead } from './use-first-run-read';

import { FIRST_RUN_ACTIONS, type FirstRunActionId, type CanOpenFirstRun } from './first-run-actions';

export function FirstRunAction({ action, canOpen }: {
  action: FirstRunActionId; canOpen: CanOpenFirstRun;
}) {
  const target = FIRST_RUN_ACTIONS[action];
  return canOpen(target.href)
    ? <Button component={Link} to={target.href} variant="outlined">{target.label}</Button>
    : <Typography color="text.secondary">{target.label}: not available yet for your current access.</Typography>;
}

export function FirstRunReadStatus({ state, label, retry }: {
  state: FirstRunRead<unknown>; label: string; retry: () => void;
}) {
  if (state.status === 'ready') return null;
  return (
    <Stack spacing={1}>
      {state.status === 'loading'
        ? <Typography role="status">Loading {label}…</Typography>
        : <Alert severity={state.status === 'refused' ? 'info' : 'error'}>
          {state.status === 'refused'
            ? `${label}: not available yet. No result has been assumed.`
            : `Could not verify ${label}. Connect and retry; no result has been assumed.`}
        </Alert>}
      {state.status !== 'loading' && <Button onClick={retry}>Retry {label}</Button>}
    </Stack>
  );
}
