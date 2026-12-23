/**
 * The failure states of a one-record staff read (feature 19 cloud screens): a
 * missing record, a refusal and a failed load are three different facts.
 */
import axios from 'axios';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';

export function RecordNotFound({ record }: { record: string }) {
  return <Alert severity="warning">{`${record} not found.`}</Alert>;
}

export function RecordReadFailure({
  record,
  error,
  onRetry,
}: {
  record: string;
  error: unknown;
  onRetry: () => void;
}) {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  if (status === 404) return <RecordNotFound record={record} />;
  if (status === 403) {
    return <Alert severity="warning">{`You do not have access to this ${record.toLowerCase()}.`}</Alert>;
  }
  return (
    <Alert
      severity="error"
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
