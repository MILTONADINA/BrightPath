/**
 * Appeal or correct a decided leave (US-06.5, FR-005). Each review writes a
 * new linked decision version on the server; the original decision stays on
 * record and is shown here unchanged. The reviewer must give a reason, and
 * the original decider is refused with CONFLICTED_REVIEWER.
 *
 * `base_version` must be the decision version the reviewer read. The leave row
 * carries it as `decision_version`; when the backend does not project it, the
 * review stays disabled rather than guessing a version.
 */

import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useReviewLeaveDecision } from '@/hooks/useBoarding/use-leave-decision';
import type { LeaveRequestRow, LeaveReviewKind, ReviewLeaveInput } from '@/lib/api/boarding/leave-decisions';
import { AttemptStatus } from './AttemptStatus';
import { BOARDING_COPY } from './messages';
import { formatDateTime, leaveStatusLabel } from './format';
import { useIntentAttempt } from './useIntentAttempt';

/** Which decided states each review may reopen (matches the backend REVIEWABLE map). */
const REVIEWABLE: Record<LeaveReviewKind, readonly string[]> = {
  appeal: ['rejected'],
  correction: ['approved', 'rejected'],
};

export function LeaveReviewPanel({ leave, online }: { leave: LeaveRequestRow; online: boolean }) {
  const review = useReviewLeaveDecision();
  const attempt = useIntentAttempt();
  const allowed = (Object.keys(REVIEWABLE) as LeaveReviewKind[]).filter((kind) =>
    REVIEWABLE[kind].includes(leave.status ?? ''),
  );
  const [kind, setKind] = useState<LeaveReviewKind | ''>(allowed.length === 1 ? allowed[0] : '');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [last, setLast] = useState<{ kind: LeaveReviewKind; input: ReviewLeaveInput } | null>(null);
  const baseVersion =
    typeof leave.decision_version === 'number' && Number.isInteger(leave.decision_version)
      ? leave.decision_version
      : null;

  if (allowed.length === 0) return null;

  const send = (reviewKind: LeaveReviewKind, input: ReviewLeaveInput) => {
    setLast({ kind: reviewKind, input });
    review.mutate(
      { leaveId: leave.id, kind: reviewKind, input, intent: attempt.take() },
      { onSuccess: () => attempt.succeed(), onError: (error) => attempt.fail(error) },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!kind || !reason.trim() || baseVersion === null) return;
    if (!online || review.isPending || attempt.locked) return;
    send(kind, { reason: reason.trim(), baseVersion });
  };

  const frozen = review.isPending || attempt.locked || attempt.outcome?.kind === 'success';
  return (
    <Box component="form" noValidate onSubmit={submit} aria-labelledby="leave-review-heading" sx={{ mt: 3 }}>
      <Typography id="leave-review-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Appeal or correct this decision
      </Typography>
      <Box sx={{ mb: 2 }} data-testid="original-decision">
        <Typography variant="body2">Current decision: {leaveStatusLabel(leave.status)}</Typography>
        {leave.approved_at && (
          <Typography variant="body2">Decided: {formatDateTime(leave.approved_at)}</Typography>
        )}
        {leave.rejection_reason && (
          <Typography variant="body2">Reason given: {leave.rejection_reason}</Typography>
        )}
        <Typography variant="caption" color="text.secondary">
          The original decision is kept on record. A review adds a new version.
        </Typography>
      </Box>
      {baseVersion === null ? (
        <Alert severity="info" data-testid="review-version-missing">
          The decision version for this leave is not available, so it can't be appealed or corrected
          here yet.
        </Alert>
      ) : (
        <Stack spacing={2}>
          <RadioGroup aria-label="Review type" value={kind} onChange={(e) => setKind(e.target.value as LeaveReviewKind)}>
            {allowed.includes('appeal') && (
              <FormControlLabel value="appeal" control={<Radio />} label="Appeal the rejection" disabled={frozen} />
            )}
            {allowed.includes('correction') && (
              <FormControlLabel value="correction" control={<Radio />} label="Correct the decision" disabled={frozen} />
            )}
          </RadioGroup>
          <TextField
            label="Reason for the review"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={touched && !reason.trim()}
            helperText={touched && !reason.trim() ? 'A reason is required' : ' '}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
            disabled={frozen}
            required
            multiline
            minRows={2}
          />
          <Box>
            <Button type="submit" variant="outlined" disabled={!online || frozen || !kind} sx={{ minHeight: 48 }}>
              Record review
            </Button>
          </Box>
        </Stack>
      )}
      <AttemptStatus
        outcome={attempt.outcome}
        successText={BOARDING_COPY.reviewRecorded}
        retrying={review.isPending}
        onRetry={() => last && online && send(last.kind, last.input)}
        onStartAgain={attempt.reset}
      />
    </Box>
  );
}
