import { Alert, Button } from '@mui/material';

function failureText(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { code?: string; message?: string; error?: { code?: string; message?: string } } } })
    ?.response?.data;
  const code = data?.error?.code ?? data?.code ?? '';
  if (code === 'APPROVER_NOT_NAMED_YET') return 'Invite and name another school approver before approving.';
  if (code === 'APPROVER_OWN_WORK') return 'Another named approver must approve your draft.';
  if (code.startsWith('RELEASE.')) return "This is not available in your school's release.";
  return data?.error?.message ?? data?.message ?? fallback;
}

export function LoadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={<Button sx={{ minHeight: 48 }} onClick={onRetry}>Retry</Button>}
    >
      {failureText(error, 'Could not load. Try again.')}
    </Alert>
  );
}

export function SaveFailure({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Alert severity="error" role="alert">
      {failureText(error, 'The outcome could not be confirmed. Refresh the list before trying again.')}
    </Alert>
  );
}
