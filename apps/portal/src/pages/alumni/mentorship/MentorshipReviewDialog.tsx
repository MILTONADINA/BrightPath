// FR-005 / US-45.4 reviewer decision dialog. The algorithmic proposal never
// creates a relationship: only this human decision can, and only when all
// four checklist items pass. The backend re-enforces every rule (CAS version,
// safeguarding block, self-review denial); the client mirrors them for UX.

import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  reviewMentorshipProposal,
  type MentorshipDecision,
  type MentorshipProposal,
  type MentorshipReviewInput,
  type MentorshipReviewOutcome,
} from '@/lib/api/alumni-mentorship';
import MentorshipReviewChecklist, { type ChecklistAnswers } from './MentorshipReviewChecklist';
import { checklistAllPass, unansweredChecklistItems } from './MentorshipReviewChecklist.helpers';
import { proposalRef } from './MentorshipProposalCard.helpers';
import { FactorList, MentorshipErrorAlert } from './mentorship-ui';
import { CONTROL_SX, TARGET_SX } from './mentorship-ui.helpers';
import { useMentorshipIntent } from './useMentorshipIntent';

const REASON_MIN = 3;
const REASON_MAX = 500;

interface Props {
  proposal: MentorshipProposal;
  onClose: () => void;
  onDecided: (outcome: MentorshipReviewOutcome) => void;
  /** 409: another reviewer changed the proposal; the queue must reload. */
  onStale: () => void;
}

function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** End of the chosen local day, as ISO-8601. */
function windowEndIso(date: string): string {
  return new Date(`${date}T23:59:59`).toISOString();
}

export default function MentorshipReviewDialog({ proposal, onClose, onDecided, onStale }: Props) {
  const [answers, setAnswers] = useState<ChecklistAnswers>({});
  const [decision, setDecision] = useState<MentorshipDecision | ''>('');
  const [reason, setReason] = useState('');
  const [windowEnd, setWindowEnd] = useState('');
  const send = useMemo(
    () => (input: MentorshipReviewInput, intentId: string) =>
      reviewMentorshipProposal(proposal.id, input, intentId),
    [proposal.id],
  );
  const intent = useMentorshipIntent(send);

  const minDate = useMemo(() => localDate(new Date(Date.now() + 86_400_000)), []);
  const allPass = checklistAllPass(answers);
  const missing = [
    ...unansweredChecklistItems(answers),
    ...(decision ? [] : ['Decision']),
    ...(reason.trim().length >= REASON_MIN ? [] : ['Reason']),
    ...(windowEnd ? [] : ['Relationship window end']),
  ];
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';
  const blocked = intent.error?.kind === 'self-review';
  const locked = busy || checking || blocked;
  const canSubmit = missing.length === 0 && (decision !== 'APPROVED' || allPass) && !locked;

  const changeChecklist = (next: ChecklistAnswers) => {
    setAnswers(next);
    if (decision === 'APPROVED' && !checklistAllPass(next)) setDecision('');
  };

  const handleOutcome = (out: Awaited<ReturnType<typeof intent.submit>>) => {
    if (out.result) onDecided(out.result);
    else if (out.error?.kind === 'stale-version') onStale();
  };

  const submit = async () => {
    const { conflict, suitability, disclosure, consent } = answers;
    if (!canSubmit || !decision || !conflict || !suitability || !disclosure || !consent) return;
    const input: MentorshipReviewInput = {
      expected_version: proposal.version,
      conflict,
      suitability,
      disclosure,
      consent,
      decision,
      reason: reason.trim(),
      window_end: windowEndIso(windowEnd),
    };
    handleOutcome(await intent.submit(input));
  };

  const ref = proposalRef(proposal.id);
  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      disableRestoreFocus
      fullWidth
      maxWidth="sm"
      aria-labelledby="mentorship-review-title"
    >
      <DialogTitle id="mentorship-review-title">Review proposal {ref}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2">
            A proposal is only a suggestion. No relationship exists unless you approve it after
            checking conflict, suitability, disclosure and consent.
          </Typography>
          <div>
            <Typography variant="subtitle2" component="h3">
              Why this pair was proposed
            </Typography>
            <FactorList factors={proposal.factors} />
          </div>
          <MentorshipReviewChecklist answers={answers} disabled={locked} onChange={changeChecklist} />
          <FormControl component="fieldset" required disabled={locked}>
            <FormLabel id="mentorship-decision" component="legend">
              Decision
            </FormLabel>
            <RadioGroup
              row
              aria-labelledby="mentorship-decision"
              name="mentorship-decision"
              value={decision}
              onChange={(e) => setDecision(e.target.value as MentorshipDecision)}
              sx={CONTROL_SX}
            >
              <FormControlLabel
                value="APPROVED"
                control={<Radio />}
                label="Approve"
                disabled={locked || !allPass}
              />
              <FormControlLabel value="REJECTED" control={<Radio />} label="Reject" />
            </RadioGroup>
            <FormHelperText>
              {allPass
                ? 'All four checks pass. You may approve or reject.'
                : 'Approval needs all four checks to pass. A flagged conflict blocks approval.'}
            </FormHelperText>
          </FormControl>
          <TextField
            label="Reason for your decision"
            required
            multiline
            minRows={3}
            value={reason}
            disabled={locked}
            onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
            helperText={`Required. ${reason.length}/${REASON_MAX} characters. This is kept as safeguarding evidence.`}
            slotProps={{ htmlInput: { maxLength: REASON_MAX } }}
          />
          <TextField
            label="Relationship window ends"
            type="date"
            required
            value={windowEnd}
            disabled={locked}
            onChange={(e) => setWindowEnd(e.target.value)}
            helperText="Required. If you approve, the relationship is bounded and ends on this date. A rejection creates no relationship."
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: minDate } }}
          />
          {missing.length > 0 && !locked && (
            <Typography variant="body2" role="status" data-testid="mentorship-review-missing">
              Still to answer: {missing.join(', ')}.
            </Typography>
          )}
          {busy && (
            <Typography role="status" variant="body2">
              Saving your decision.
            </Typography>
          )}
          {checking && (
            <Alert severity="warning" role="alert" data-testid="mentorship-review-checking">
              We could not confirm whether your decision was saved. Check its status: this sends the
              same decision again and can never record it twice.
            </Alert>
          )}
          {intent.error && !checking && <MentorshipErrorAlert error={intent.error} />}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy} sx={TARGET_SX}>
          {checking || blocked ? 'Close' : 'Cancel'}
        </Button>
        {checking ? (
          <Button
            variant="contained"
            sx={TARGET_SX}
            onClick={() => { void intent.checkStatus().then(handleOutcome); }}
          >
            Check status
          </Button>
        ) : (
          <Button variant="contained" sx={TARGET_SX} disabled={!canSubmit} onClick={() => { void submit(); }}>
            Record decision
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
