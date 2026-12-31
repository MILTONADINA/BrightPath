/** A failed or refused read is stated, never shown as an empty list. */
import { Alert, Button } from '@mui/material';
import { describeCompetencyRefusal } from '../competency-attempts/competency-copy';
import { competencyErrorCode } from '../competency-attempts/competency-contract';

export function ReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const code = competencyErrorCode(error);
  if (code === 'RELEASE.OPERATION.DISABLED' || code === 'RELEASE_AUTHORITY_UNAVAILABLE') {
    return <Alert severity="info">This is not available in your school&apos;s release.</Alert>;
  }
  const refusal = describeCompetencyRefusal(error);
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        refusal.kind === 'denied' ? undefined : (
          <Button sx={{ minHeight: 48 }} onClick={onRetry}>
            Retry
          </Button>
        )
      }
    >
      {refusal.kind === 'denied' ? refusal.message : 'Could not load. Try again.'}
    </Alert>
  );
}
