import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { isReleaseRefusal } from './enrol-api';
import { ENROL_COPY as C } from './enrol.strings';

/** INV-TRUTH-001: a failed read is never shown as an empty list. */
export function ReadFailure({ error, retry }: { error: unknown; retry: () => void }) {
  if (isReleaseRefusal(error)) return <Alert severity="info">{C.notInRelease}</Alert>;
  return (
    <Alert
      severity="error"
      role="alert"
      action={<Button color="inherit" sx={{ minHeight: 48 }} onClick={retry}>{C.retry}</Button>}
    >
      {C.loadFailed}
    </Alert>
  );
}
