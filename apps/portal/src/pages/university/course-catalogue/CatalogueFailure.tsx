/** A refused or failed read or write, in words. A failed read is never "none". */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { courseCatalogueError } from '@/lib/api/university/course-catalogue';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

const NOT_IN_RELEASE = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);
const RELEASE_TEXT = "This is not available in your school's release.";

export function ReadFailed({ error, retry }: { error: unknown; retry: () => void }) {
  const { code } = courseCatalogueError(error);
  if (code && NOT_IN_RELEASE.has(code)) {
    return <Alert severity="info" role="alert">{RELEASE_TEXT}</Alert>;
  }
  return (
    <Alert
      severity="error"
      role="alert"
      action={<Button color="inherit" onClick={retry} sx={{ minHeight: 48 }}>Retry</Button>}
    >
      Could not load. Try again.
    </Alert>
  );
}

export function WriteRefused({ error }: { error: unknown }) {
  const { code, message } = courseCatalogueError(error);
  // INV-VERIFY-191: a known release refusal first, then no answer, 408 or 5xx.
  const text = code && NOT_IN_RELEASE.has(code)
    ? RELEASE_TEXT
    : isSaveOutcomeUnknown(error)
      ? 'The change was not confirmed. It may have been saved. Check the list before you try again.'
      : message ?? 'The change was refused.';
  return <Alert severity="error" role="alert">{text}</Alert>;
}
