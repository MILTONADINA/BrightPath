/**
 * B1229: the failure state of a record list on the finance screens. A failed
 * read is announced and offered for retry, never shown as an empty list
 * (INV-TRUTH-001).
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { TARGET_SX } from './CollectionStates.helpers';

export type PickerFailureKind = 'disabled' | 'denied' | 'error';

const MESSAGES: Record<PickerFailureKind, string> = {
  disabled: "This is not available in your school's release.",
  denied: 'You do not have permission to see this list.',
  error: 'Could not load. Try again.',
};

export function PickerFailure({ kind, onRetry }: { kind: PickerFailureKind; onRetry: () => void }) {
  return (
    <Alert
      severity={kind === 'error' ? 'error' : 'info'}
      role="alert"
      sx={{ mb: 1 }}
      action={
        kind === 'error' ? (
          <Button color="inherit" onClick={onRetry} sx={TARGET_SX}>
            Try again
          </Button>
        ) : undefined
      }
    >
      {MESSAGES[kind]}
    </Alert>
  );
}
