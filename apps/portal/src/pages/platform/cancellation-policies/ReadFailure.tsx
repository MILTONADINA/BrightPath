import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { readFailure } from './cancellation-policies-api';

export default function ReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { text, retry } = readFailure(error);
  return (
    <Alert
      severity={retry ? 'error' : 'info'}
      role="alert"
      action={retry ? <Button sx={{ minHeight: 48 }} color="inherit" onClick={onRetry}>Try again</Button> : undefined}
    >
      {text}
    </Alert>
  );
}
