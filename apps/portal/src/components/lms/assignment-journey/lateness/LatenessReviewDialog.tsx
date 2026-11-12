/**
 * US-64.4 typed lateness review: POST /assignments/lateness/:attemptId/review with
 * { intent_id, outcome, reasonCode, factVersion } and the same Idempotency-Key.
 * Outcomes: ACCEPT, ACCEPT_WITH_EXTENSION, APPLY_POLICY, REFER. APPLY_POLICY is offered
 * and the server's refusal (no approved effective policy) is shown as it is; the client
 * never invents a policy. The dialog never shows a penalty or misconduct label.
 * Errors are discriminated by response code only.
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { journeyErrorCode, useJourneyIntent } from '@/hooks/queries/useLmsAssignmentJourney';
import {
  type JourneyLatenessFactVersion,
  type JourneyReviewOutcome,
  useLatenessReview,
} from '@/hooks/queries/useLmsAssignmentJourneyLateness';
import { LatenessChip } from '../JourneyChips';
import { JourneyErrorNotice, JourneyOfflineNotice } from '../JourneyStateNotice';
import { REVIEW_OUTCOME_OPTIONS, checkReasonCode, reviewOutcomeLabel } from './latenessLabels';

export const POLICY_REQUIRED_CODE = 'LMS.ASSIGNMENT.POLICY_REQUIRED';
export const REVIEW_NOT_OPEN_CODE = 'LMS.ASSIGNMENT.REVIEW_NOT_OPEN';

interface LatenessReviewDialogProps {
  open: boolean;
  attemptId: string;
  learnerName: string;
  /** The fact version in force; the review appends version factVersion + 1. */
  fact: JourneyLatenessFactVersion | null;
  onClose: () => void;
}

export function LatenessReviewDialog({ open, attemptId, learnerName, fact, onClose }: LatenessReviewDialogProps) {
  const online = useOnlineStatus();
  const intentFor = useJourneyIntent();
  const review = useLatenessReview(attemptId);
  const [outcome, setOutcome] = useState<JourneyReviewOutcome | ''>('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);
  const { reset } = review;

  useEffect(() => {
    if (!open) { reset(); setOutcome(''); setReason(''); setTouched(false); }
  }, [open, reset]);
  useEffect(() => { if (review.data || review.error) bannerRef.current?.focus(); }, [review.data, review.error]);

  if (!fact) return null;
  const check = checkReasonCode(reason);
  const code = review.error ? journeyErrorCode(review.error) : null;
  const ready = online && outcome !== '' && check.ok && !review.isPending && !review.data;

  const submit = () => {
    setTouched(true);
    if (outcome === '' || !check.ok || !ready) return;
    // Same attempt + fact version + outcome + reason is one intent; a retry replays it.
    const intent_id = intentFor(JSON.stringify(['lateness-review', attemptId, fact.factVersion, outcome, check.code]));
    review.mutate({ intent_id, outcome, reasonCode: check.code, factVersion: fact.factVersion });
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="lateness-review-title" fullWidth maxWidth="sm">
      <DialogTitle id="lateness-review-title">Review lateness — {learnerName}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography variant="body2">Fact version {fact.factVersion}:</Typography>
            <LatenessChip lateness={fact.classification} />
          </Stack>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Your outcome is recorded as a new fact version. The current fact and the mark are not changed.
          </Typography>
          {!online && <JourneyOfflineNotice />}
          <FormControl required disabled={Boolean(review.data)}>
            <FormLabel id="lateness-review-outcome-label">Outcome</FormLabel>
            <RadioGroup
              aria-labelledby="lateness-review-outcome-label"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as JourneyReviewOutcome)}
            >
              {REVIEW_OUTCOME_OPTIONS.map((option) => (
                <FormControlLabel
                  key={option.value}
                  value={option.value}
                  control={<Radio slotProps={{ input: { 'aria-describedby': `lateness-outcome-${option.value}` } }} />}
                  label={
                    <span>
                      {option.label}
                      <Typography id={`lateness-outcome-${option.value}`} variant="caption" component="span" sx={{ display: 'block', color: 'text.secondary' }}>
                        {option.description}
                      </Typography>
                    </span>
                  }
                />
              ))}
            </RadioGroup>
          </FormControl>
          <TextField
            label="Reason code"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            required
            disabled={Boolean(review.data)}
            error={touched && !check.ok}
            helperText={touched && !check.ok ? check.message : 'Use your school’s reason code.'}
            slotProps={{ htmlInput: { maxLength: 64, autoCapitalize: 'characters' } }}
          />
          <div ref={bannerRef} tabIndex={-1} aria-live="polite">
            {review.data && (
              <Alert severity="success">
                <AlertTitle>{review.data.replayed ? 'Already recorded' : 'Review recorded'}</AlertTitle>
                Fact version {review.data.body.factVersion}: {reviewOutcomeLabel(review.data.body.reviewOutcome)}. The earlier
                fact is kept.
              </Alert>
            )}
            {code === POLICY_REQUIRED_CODE && (
              <Alert severity="info" role="alert">
                <AlertTitle>No approved policy</AlertTitle>
                Your school has no approved, effective assessment policy, so a policy cannot be applied. Nothing was changed.
                Choose another outcome or refer the work for review.
              </Alert>
            )}
            {code === REVIEW_NOT_OPEN_CODE && (
              <Alert severity="warning" role="alert">
                <AlertTitle>Review already recorded</AlertTitle>
                This fact is no longer open for review, possibly because someone else reviewed it. Close and reload the facts.
              </Alert>
            )}
            {review.error && code !== POLICY_REQUIRED_CODE && code !== REVIEW_NOT_OPEN_CODE && (
              <JourneyErrorNotice error={review.error} onRetry={submit} fallbackTitle="Could not record the review" />
            )}
          </div>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{review.data ? 'Close' : 'Cancel'}</Button>
        {!review.data && (
          <Button
            variant="contained"
            onClick={submit}
            disabled={!ready}
            startIcon={review.isPending ? <CircularProgress size={16} aria-hidden /> : undefined}
          >
            {review.isPending ? 'Recording…' : 'Record outcome'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
