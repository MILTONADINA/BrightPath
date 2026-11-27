import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { classifyLifecycleError, lifecycleErrorMessage } from '@/lib/api/saas-lifecycle';

export function ListSkeleton({ label }: { label: string }) {
  return (
    <Stack spacing={1} role="status" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} variant="rounded" height={40} />
      ))}
    </Stack>
  );
}

/** Error/denied state for an operator list; a denied list shows no controls. */
export function ListError({ error, onRetry, testId }: { error: unknown; onRetry: () => void; testId: string }) {
  const failure = classifyLifecycleError(error);
  if (failure.kind === 'denied') {
    return (
      <Alert severity="info" data-testid={`${testId}-denied`}>
        This feature is not available.
      </Alert>
    );
  }
  return (
    <Alert
      severity="error"
      role="alert"
      data-testid={`${testId}-error`}
      action={
        <Button color="inherit" onClick={onRetry} sx={{ minHeight: 48 }}>
          Try again
        </Button>
      }
    >
      {lifecycleErrorMessage(failure)}
    </Alert>
  );
}

interface PageControlsProps {
  pageNumber: number;
  hasNext: boolean;
  hasPrevious: boolean;
  onNext: () => void;
  onPrevious: () => void;
  label: string;
}

export function PageControls({ pageNumber, hasNext, hasPrevious, onNext, onPrevious, label }: PageControlsProps) {
  if (!hasNext && !hasPrevious) return null;
  return (
    <Box component="nav" aria-label={`${label} pages`} sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mt: 1 }}>
      <Button onClick={onPrevious} disabled={!hasPrevious} sx={{ minHeight: 48 }}>
        Previous page
      </Button>
      <Typography variant="body2" aria-live="polite">
        Page {pageNumber} (up to 100 rows)
      </Typography>
      <Button onClick={onNext} disabled={!hasNext} sx={{ minHeight: 48 }}>
        Next page
      </Button>
    </Box>
  );
}
