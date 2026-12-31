/** Feature 91 FR-022: a failed or refused read is never shown as "no approvals". */
import { Alert, Button } from '@mui/material';
import { competencyErrorCode, competencyHttpStatus } from './competency-contract';
import { describeCompetencyRefusal } from './competency-copy';

interface AccommodationReadNoticeProps {
  error: unknown;
  onRetry: () => void;
}

export function AccommodationReadNotice({ error, onRetry }: AccommodationReadNoticeProps) {
  const code = competencyErrorCode(error);
  const notOffered = code === 'RELEASE.OPERATION.DISABLED' || code === 'RELEASE_AUTHORITY_UNAVAILABLE';
  const refusal = describeCompetencyRefusal(error);
  const denied = refusal.kind === 'denied' || competencyHttpStatus(error) === 403;
  const message = notOffered
    ? "This is not available in your school's release."
    : denied
      ? refusal.message
      : 'Could not load. Try again.';

  return (
    <Alert
      severity={notOffered ? 'info' : 'error'}
      action={
        notOffered || denied ? undefined : (
          <Button sx={{ minHeight: 48 }} onClick={onRetry}>
            Retry accommodations
          </Button>
        )
      }
    >
      Approved accommodations: {message} Only approvals recorded in this session are shown.
    </Alert>
  );
}
