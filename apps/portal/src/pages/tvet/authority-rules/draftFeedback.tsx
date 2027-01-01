/** Failed reads and writes of the authority draft forms, each announced. */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { toStaffApiError } from '@/lib/api/tertiary-staff';

const NOT_RELEASED = "This is not available in your school's release.";

export function DraftReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (toStaffApiError(error).code.startsWith('RELEASE')) {
    return <Alert severity="info">{NOT_RELEASED}</Alert>;
  }
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" onClick={onRetry} sx={{ minHeight: 48 }}>
          Try again
        </Button>
      }
    >
      Could not load. Try again.
    </Alert>
  );
}

function writeMessage(code: string): string {
  if (code.startsWith('RELEASE')) return NOT_RELEASED;
  if (code === 'INSTITUTION.RULE_VERSION.CONFLICT') {
    return 'Not saved. This changed since you read it. Check the latest version and try again.';
  }
  if (code === 'OPERATION.NOT_PERMITTED') return 'Another person has to publish this draft.';
  return `Not saved. Try again. (${code})`;
}

export function DraftWriteFailure({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Alert severity="error" role="alert">
      {writeMessage(toStaffApiError(error).code)}
    </Alert>
  );
}
