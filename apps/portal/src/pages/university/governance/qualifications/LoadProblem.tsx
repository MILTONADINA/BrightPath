import { Alert, Button } from '@mui/material';
import { describeRefusal } from '@/components/governed/describe-refusal';

export function LoadProblem({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button sx={{ minHeight: 48 }} onClick={retry}>
          Retry
        </Button>
      }
    >
      Could not load. Try again. {describeRefusal(error).text}
    </Alert>
  );
}
