import { Alert, AlertTitle } from '@mui/material';
import type { InstitutionErrorState } from './institutionErrors';

/** Shared denied / disabled / error states. Status is given in text. */
export function InstitutionStateNotice({ state }: { state: InstitutionErrorState }) {
  if (state.kind === 'disabled') {
    return (
      <Alert severity="info" role="status">
        <AlertTitle>Not available in this release</AlertTitle>
        Institution setup is not enabled for this release yet.
      </Alert>
    );
  }
  if (state.kind === 'denied') {
    return (
      <Alert severity="warning" role="status">
        <AlertTitle>Access denied</AlertTitle>
        You do not have a grant for this institution. A group-level role does not give access to an
        institution; ask the tenant owner for a grant on this institution.
      </Alert>
    );
  }
  if (state.kind === 'incomplete') return null;
  return (
    <Alert severity="error" role="alert">
      <AlertTitle>{state.kind === 'conflict' ? 'This changed elsewhere' : 'Could not save'}</AlertTitle>
      {state.message}
    </Alert>
  );
}
