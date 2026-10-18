import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';

interface ReportDatasetStateProps {
  isLoading: boolean;
  error: unknown;
  isEmpty: boolean;
  loadingLabel: string;
  errorTitle: string;
  errorMessage: string;
  emptyMessage: string;
  onRetry: () => void;
}

/** Mutually exclusive loading, outage, and verified-empty report states. */
export function ReportDatasetState({
  isLoading,
  error,
  isEmpty,
  loadingLabel,
  errorTitle,
  errorMessage,
  emptyMessage,
  onRetry,
}: ReportDatasetStateProps) {
  if (isLoading) {
    return (
      <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}>
        <CircularProgress size={16} />
        {loadingLabel}
      </Box>
    );
  }
  if (error) {
    return (
      <Alert
        severity="error"
        action={<Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}
      >
        <AlertTitle>{errorTitle}</AlertTitle>
        {errorMessage}
      </Alert>
    );
  }
  if (isEmpty) return <Alert severity="info" role="status">{emptyMessage}</Alert>;
  return null;
}
