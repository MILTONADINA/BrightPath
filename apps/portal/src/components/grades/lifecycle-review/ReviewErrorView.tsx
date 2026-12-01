/**
 * Typed refusal view for moderation/approval. Clients discriminate by the
 * server `code`, never by HTTP status; the code itself is always shown.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import {
  GRADE_REVIEW_CODES as C,
  type GradeReviewError,
  type GradeReviewRecord,
} from '@/lib/api/academic-publication/grade-reviews';
import { outcomeLabel } from './review-eligibility';

interface Explanation {
  title: string;
  body: string;
  severity: 'error' | 'warning' | 'info';
}

function explainReviewError(code: string, status: number | null): Explanation {
  // PREFLIGHT G5.2: no response, or a 5xx, means the server may have recorded the
  // decision. It is never shown as refused ("nothing was published").
  if (code === C.NETWORK || (status !== null && status >= 500)) {
    return {
      severity: 'warning',
      title: 'Outcome unknown',
      body: 'The server did not confirm this decision, so it may or may not have been recorded. Nothing is shown as recorded. Retrying the same decision is safe: it cannot create a second outcome.',
    };
  }
  switch (code) {
    case C.STALE_BASE:
    case C.CONCURRENT_CHANGE:
      return {
        severity: 'warning',
        title: 'This grade changed since you opened it',
        body: 'Nothing was recorded and nothing was published. Reload to review the current version.',
      };
    case C.DUPLICATE:
      return {
        severity: 'info',
        title: 'A decision was already recorded',
        body: 'This version already has a decision of this kind; the original outcome stands and no second outcome was created.',
      };
    case C.SELF_APPROVAL:
      return {
        severity: 'error',
        title: 'Self-approval is not allowed',
        body: 'You prepared or submitted this grade (under one of your roles). An independent authorised approver must decide.',
      };
    case C.CONFLICT:
      return {
        severity: 'error',
        title: 'Reviewer conflict',
        body: 'A reviewer with a conflict of interest, or the preparer of the grade, cannot record this decision.',
      };
    case C.STAGE_DISABLED:
      return {
        severity: 'error',
        title: 'Stage not in the school policy',
        body: "The school's signed assessment policy does not have this stage.",
      };
    case C.POLICY_NOT_SIGNED:
      return {
        severity: 'error',
        title: 'No signed assessment policy',
        body: 'Review is disabled until the school signs its assessment policy.',
      };
    case C.INVALID_TRANSITION:
      return {
        severity: 'warning',
        title: 'This version is not eligible',
        body: 'The version is not in the state this decision requires. Reload to see its current state.',
      };
    case C.NOT_GRANTED:
    case C.OPERATION_DISABLED:
      return {
        severity: 'error',
        title: 'Not permitted',
        body: 'You are not authorised for this operation, or it is not enabled for this school.',
      };
    default:
      return {
        severity: 'error',
        title: 'The decision was refused',
        body: 'Nothing was published.',
      };
  }
}

interface ReviewErrorViewProps {
  error: GradeReviewError;
  /** The original decision, shown when the server reports a duplicate. */
  original?: GradeReviewRecord | null;
  onReload?: () => void;
}

export function ReviewErrorView({ error, original, onReload }: ReviewErrorViewProps) {
  const explanation = explainReviewError(error.code, error.status);
  return (
    <Alert severity={explanation.severity} role="alert" data-testid="review-error">
      <AlertTitle>{explanation.title}</AlertTitle>
      <Box component="p" sx={{ m: 0 }}>{explanation.body}</Box>
      {error.code === C.DUPLICATE && original && (
        <Box component="p" sx={{ mt: 1, mb: 0 }} data-testid="original-outcome">
          Original outcome: <strong>{outcomeLabel(original.outcome)}</strong> by{' '}
          {original.reviewer_name ?? original.reviewer_id} on{' '}
          {new Date(original.decided_at).toLocaleString()}
        </Box>
      )}
      <Box component="p" sx={{ mt: 1, mb: 0, fontSize: '0.75rem' }}>
        Server code: <code data-testid="review-error-code">{error.code}</code>
      </Box>
      {onReload && (
        <Button size="small" sx={{ mt: 1 }} onClick={onReload}>
          Reload current version
        </Button>
      )}
    </Alert>
  );
}
