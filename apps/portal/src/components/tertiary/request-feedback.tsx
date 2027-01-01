/**
 * Read and write failure states for the tertiary and TVET publication screens.
 * A failed read is announced, never shown as an empty list (INV-TRUTH-001).
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { toStaffApiError } from '@/lib/api/tertiary-staff';

const NOT_RELEASED = "This is not available in your school's release.";

export function ReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { code, status } = toStaffApiError(error);
  const released = !code.startsWith('RELEASE');
  const message = !released
    ? NOT_RELEASED
    : status === 403
      ? 'You do not have permission to see this list.'
      : 'Could not load. Try again.';
  return (
    <Alert
      severity={released ? 'error' : 'info'}
      role="alert"
      action={
        released && status !== 403 ? (
          <Button color="inherit" onClick={onRetry} sx={{ minHeight: 48 }}>
            Try again
          </Button>
        ) : undefined
      }
    >
      {message}
    </Alert>
  );
}

export function WriteFailure({ error }: { error: unknown }) {
  if (!error) return null;
  const { code, message } = toStaffApiError(error);
  return (
    <Alert severity="error" role="alert">
      {code.startsWith('RELEASE') ? NOT_RELEASED : `Not saved. ${message || 'Try again.'} (${code})`}
    </Alert>
  );
}
