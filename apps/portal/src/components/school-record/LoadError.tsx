import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { loadFailure } from '@/lib/api/school-record-errors';

export function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" onClick={retry} sx={{ minHeight: 48 }}>
          Retry
        </Button>
      }
    >
      {loadFailure(error)}
    </Alert>
  );
}
