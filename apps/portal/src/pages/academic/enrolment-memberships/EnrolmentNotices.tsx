import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import type { EnrolmentFailure } from '@/lib/api/enrolment-memberships/failure';

export function NotAvailable() {
  return (
    <Alert severity="info">
      <AlertTitle>Enrolment is not available</AlertTitle>
      This action is not available to you in this release. Nothing was changed.
    </Alert>
  );
}

export function FailureNotice({ failure, onStartNew }: { failure: EnrolmentFailure; onStartNew: () => void }) {
  return (
    <Alert
      severity={failure.kind === 'refused' ? 'error' : 'warning'}
      action={
        failure.kind === 'indeterminate' ? <Button onClick={onStartNew}>Start a new request</Button> : undefined
      }
    >
      {failure.message}
      {failure.code ? ` (code: ${failure.code})` : ''}
    </Alert>
  );
}
