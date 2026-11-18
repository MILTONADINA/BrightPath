/**
 * FR-002 / US-60.2: records an independent review of one protective measure
 * (continue, extend or end, with a reason). The protective action itself is
 * never changed here. One intent id is minted when the dialog opens and reused
 * for every retry, so a timed-out request replays to one review. Offline, the
 * portal saves nothing and says so (LB-18).
 */
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  recordProtectiveMeasureReview,
  type MeasureReviewDecision,
  type MeasureReviewInput,
} from '@/lib/api/disciplinary/conduct-measure-review';
import { COPY } from './conduct-copy';
import { classifyConductError } from './conduct-error';

const DECISION_TEXT: Record<MeasureReviewDecision, string> = {
  continue: 'Continue until its end time',
  extend: 'Extend with a new review and end time',
  end: 'End the measure now',
};

/** Closed reason vocabulary sent as reason_code (lowercase, underscores). */
const REASON_TEXT: Record<string, string> = {
  risk_continues: 'The safety risk continues',
  risk_reduced: 'The safety risk has reduced',
  risk_resolved: 'The safety risk is resolved',
  further_information_needed: 'More information is needed before ending it',
};

/** `datetime-local` value (local time) to an ISO instant, or '' when empty/invalid. */
function toInstant(local: string): string {
  if (local === '') return '';
  const t = Date.parse(local);
  return Number.isNaN(t) ? '' : new Date(t).toISOString();
}

export function ProtectiveMeasureReviewDialog({
  measureId,
  incidentId,
  open,
  onClose,
}: {
  measureId: string;
  incidentId: string;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [intentId, setIntentId] = useState('');
  const [decision, setDecision] = useState<MeasureReviewDecision>('continue');
  const [reason, setReason] = useState('');
  const [reviewBy, setReviewBy] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;

  useEffect(() => {
    if (open) {
      setIntentId(crypto.randomUUID());
      setDecision('continue');
      setReason('');
      setReviewBy('');
      setExpiresAt('');
    }
  }, [open]);

  const mutation = useMutation({
    mutationFn: (input: MeasureReviewInput) => recordProtectiveMeasureReview(measureId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['conduct', 'protective-measures', incidentId] });
      onClose();
    },
  });

  const isExtend = decision === 'extend';
  const reviewInstant = toInstant(reviewBy);
  const expiryInstant = toInstant(expiresAt);
  const windowIncomplete = isExtend && (reviewInstant === '' || expiryInstant === '');
  const windowOrdered = !isExtend || windowIncomplete || reviewInstant < expiryInstant;
  const incomplete = reason === '' || windowIncomplete || !windowOrdered;
  const failure = mutation.isError ? classifyConductError(mutation.error) : null;

  const submit = () => {
    const input: MeasureReviewInput = { intent_id: intentId, decision, reason_code: reason };
    if (isExtend) {
      input.new_review_by = reviewInstant;
      input.new_expires_at = expiryInstant;
    }
    mutation.mutate(input);
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="measure-review-title" fullWidth maxWidth="sm">
      <DialogTitle id="measure-review-title">Record independent review</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Only a person who did not record or authorise this measure can review it. The protective
            action stays the same; this review decides whether it continues, is extended or ends.
          </Typography>
          {!online && (
            <Alert severity="warning" role="status">
              {COPY.offline}
            </Alert>
          )}
          <TextField
            select
            label="Decision"
            value={decision}
            onChange={(event) => setDecision(event.target.value as MeasureReviewDecision)}
          >
            {Object.entries(DECISION_TEXT).map(([value, label]) => (
              <MenuItem key={value} value={value}>{label}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            required
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          >
            {Object.entries(REASON_TEXT).map(([value, label]) => (
              <MenuItem key={value} value={value}>{label}</MenuItem>
            ))}
          </TextField>
          {isExtend && (
            <>
              <TextField
                required
                type="datetime-local"
                label="Next independent review by"
                value={reviewBy}
                onChange={(event) => setReviewBy(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                required
                type="datetime-local"
                label="New end time"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
                error={!windowOrdered}
                helperText={windowOrdered ? undefined : 'The end time must be after the next review time.'}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </>
          )}
          {failure && (
            <Alert severity="warning" role="alert">
              {failure.kind === 'offline'
                ? COPY.offline
                : failure.kind === 'disabled'
                  ? COPY.disabled
                  : failure.gateText ?? (failure.kind === 'denied' ? COPY.denied : COPY.error)}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!online || incomplete || mutation.isPending || intentId === ''}
          onClick={submit}
        >
          {mutation.isPending ? 'Saving' : mutation.isError ? COPY.retry : 'Record review'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
