import Alert from '@mui/material/Alert';
import { describeRoleChange } from './role-set';

/** BM-064: shown after a refused save; `after` is null until the roles are read again. */
export function StaleRolesNotice({ before, after }: { before: string[]; after: string[] | null }) {
  return (
    <Alert severity="warning">
      Nothing was saved: these roles changed after you opened them.{' '}
      {after ? `${describeRoleChange(before, after)} Check the roles, then save again.` : null}
    </Alert>
  );
}
