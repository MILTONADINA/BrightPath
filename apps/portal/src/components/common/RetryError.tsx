import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";

interface RetryErrorProps {
  /** Error message to display */
  error: string;
  /** Callback invoked when the user clicks Retry */
  onRetry: () => void;
}

/**
 * Standardised error banner with a retry action.
 *
 * Usage:
 *   <RetryError error={error.message} onRetry={refetch} />
 */
export function RetryError({ error, onRetry }: RetryErrorProps) {
  return (
    <Alert
      severity="error"
      sx={{ my: 2 }}
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      {error}
    </Alert>
  );
}
