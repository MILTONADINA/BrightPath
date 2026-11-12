/**
 * Assessor view: the server's conflict-check result for the last record
 * attempt (FR-014). Only the server decides; this shows its answer by code.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import { workLeaveErrorMessage, type WorkLeaveError } from './workLeaveErrors';
import { InlineError } from './WorkLeaveStatus';

interface AssessmentConflictResultProps {
  error: WorkLeaveError | null;
  recorded: boolean;
  onReview?: () => void;
}

export default function AssessmentConflictResult({ error, recorded, onReview }: AssessmentConflictResultProps) {
  if (recorded) {
    return (
      <Alert severity="success" sx={{ mt: 2 }} data-testid="conflict-check-result" data-conflict="passed">
        <AlertTitle>Conflict check: passed</AlertTitle>
        No conflict of interest was found and you are not the person assessed.
      </Alert>
    );
  }
  if (!error) return null;
  if (error.kind === 'conflictOfInterest' || error.kind === 'separationOfDuties') {
    return (
      <Alert severity="warning" role="alert" sx={{ mt: 2 }} data-testid="conflict-check-result" data-conflict="blocked">
        <AlertTitle>Conflict check: blocked</AlertTitle>
        {workLeaveErrorMessage(error, 'assessment')} Nothing was recorded.
      </Alert>
    );
  }
  if (error.kind === 'stale') {
    return (
      <Alert
        severity="warning"
        role="alert"
        sx={{ mt: 2 }}
        data-testid="conflict-check-result"
        data-conflict="reviewable"
        action={onReview ? (
          <Button color="inherit" size="small" onClick={onReview} sx={{ minHeight: 48 }}>
            Review current version
          </Button>
        ) : undefined}
      >
        <AlertTitle>Reviewable conflict</AlertTitle>
        The assessment was corrected by someone else. Review the current version, then correct it
        again if needed. Nothing was recorded.
      </Alert>
    );
  }
  return <InlineError error={error} subject="assessment" />;
}
