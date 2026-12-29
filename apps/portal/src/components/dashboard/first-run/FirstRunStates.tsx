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
    : <Typography color="text.secondary">{target.label}: your current access does not include this.</Typography>;
}

export function FirstRunReadStatus({ state, label, retry }: {
  state: FirstRunRead<unknown>; label: string; retry: () => void;
}) {
  if (state.status === 'ready') return null;
  return (
    <Stack spacing={1}>
      {state.status === 'loading'
        ? <Typography role="status">Loading {label}…</Typography>
        : <Alert severity={state.status === 'error' ? 'error' : 'info'}>
          {state.status === 'refused' && `${label}: not available yet. No result has been assumed.`}
          {state.status === 'denied' &&
            `${label}: your current access does not include this. Ask your school administrator to review your access.`}
          {state.status === 'error' &&
            `Could not verify ${label}. Connect and retry; no result has been assumed.`}
        </Alert>}
      {state.status !== 'loading' && <Button onClick={retry}>Retry {label}</Button>}
    </Stack>
  );
}
