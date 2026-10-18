import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import type { BulkItemOutcome } from '@/lib/api/bulk-operation-outcomes';

interface BulkPartialResultAlertProps {
  outcomes?: BulkItemOutcome[];
  labelFor?: (requestedId: string) => string;
}

export function BulkPartialResultAlert({
  outcomes,
  labelFor = (id) => id,
}: BulkPartialResultAlertProps) {
  const failed = outcomes?.filter((outcome) => outcome.status === 'failed') ?? [];
  if (failed.length === 0) return null;
  const succeeded = (outcomes?.length ?? 0) - failed.length;
  return (
    <Alert severity="warning">
      <AlertTitle>Partial completion</AlertTitle>
      {succeeded} succeeded. The {failed.length} failed items remain selected for retry.
      <Box component="ul" sx={{ mt: 1, pl: 2 }}>
        {failed.map((outcome) => (
          <li key={outcome.requestedId}>
            {labelFor(outcome.requestedId)}: {outcome.reason || 'Not completed'}
          </li>
        ))}
      </Box>
    </Alert>
  );
}
