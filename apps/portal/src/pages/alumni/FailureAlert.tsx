import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { alumniFailureMessage, READ_FAILED } from './readError.helpers';

export function FailureAlert({ error, fallback = READ_FAILED, onRetry }: {
  error: unknown;
  fallback?: string;
  onRetry?: () => void;
}) {
  return (
    <Alert
      severity="warning"
      role="alert"
      action={onRetry ? <Button onClick={onRetry} sx={{ minHeight: 48 }}>Retry</Button> : undefined}
    >
      {alumniFailureMessage(error, fallback)}
    </Alert>
  );
}
