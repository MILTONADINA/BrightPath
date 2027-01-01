import { Alert, Button } from '@mui/material';
import { isNotOffered } from './redirect-allowlist-api';

/** INV-TRUTH-001: a failed read is stated as one, never shown as empty. */
export function ReadFailure({ error, retry }: { error: unknown; retry: () => void }) {
  if (isNotOffered(error)) {
    return <Alert severity="info" role="alert">This is not available in your school&apos;s release.</Alert>;
  }
  return (
    <Alert severity="error" role="alert"
      action={<Button color="inherit" sx={{ minHeight: 48 }} onClick={retry}>Retry</Button>}>
      Could not load. Try again.
    </Alert>
  );
}
