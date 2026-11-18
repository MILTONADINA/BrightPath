/**
 * Human leave decision against the current custody snapshot (US-06.5, FR-005).
 *
 * The approver must confirm they reviewed the custody facts shown. The
 * decision carries that snapshot's digest; if custody changed in between, the
 * server answers CUSTODY_CHANGED, the banner appears, the snapshot reloads and
 * the review confirmation is cleared, so the approver must review again before
 * deciding. A reason is required for every decision.
 */

import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useDecideLeave, useLeaveCustodySnapshot } from '@/hooks/useBoarding/use-leave-decision';
import type { DecideLeaveInput, LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';
import { AttemptStatus } from './AttemptStatus';
import { BOARDING_COPY } from './messages';
import { QueryStates } from './ScreenStates';
import { useIntentAttempt } from './useIntentAttempt';

const RE_REVIEW_CODES = new Set(['CUSTODY_CHANGED', 'CUSTODY_REVIEW_REQUIRED', 'POLICY_REVIEW_REQUIRED']);

export function LeaveDecisionPanel({ leave, online }: { leave: LeaveRequestRow; online: boolean }) {
  const snapshot = useLeaveCustodySnapshot(leave.id);
  const decide = useDecideLeave();
  const attempt = useIntentAttempt();
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT' | ''>('');
  const [reason, setReason] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [custodyChanged, setCustodyChanged] = useState(false);
  const [touched, setTouched] = useState(false);
  const [lastInput, setLastInput] = useState<DecideLeaveInput | null>(null);
  const [decided, setDecided] = useState<'APPROVE' | 'REJECT' | null>(null);

  const send = (input: DecideLeaveInput) => {
    setLastInput(input);
    decide.mutate(
      { leaveId: leave.id, input, intent: attempt.take() },
      {
        onSuccess: () => {
          attempt.succeed();
          setDecided(input.decision);
        },
        onError: (error) => {
          const outcome = attempt.fail(error);
          if (outcome.code && RE_REVIEW_CODES.has(outcome.code)) {
            setCustodyChanged(true);
            setReviewed(false);
            void snapshot.refetch();
          }
        },
      },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    const ref = snapshot.data?.custody_snapshot_ref;
    if (!decision || !reason.trim() || !reviewed || !ref) return;
    if (!online || decide.isPending || attempt.locked) return;
    setCustodyChanged(false);
    send({ decision, reason: reason.trim(), custodySnapshotRef: ref });
  };

  const frozen = decide.isPending || attempt.locked || decided !== null;
  return (
    <Box component="form" noValidate onSubmit={submit} aria-labelledby="leave-decision-heading">
      <Typography id="leave-decision-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Decide this leave request
      </Typography>
      {custodyChanged && (
        <Alert severity="warning" role="alert" sx={{ mb: 2 }} data-testid="custody-changed-banner">
          {BOARDING_COPY.custodyChanged}
        </Alert>
      )}
      <QueryStates query={snapshot} loadingLabel="Loading current custody details">
        {snapshot.data && (
          <Box sx={{ mb: 2 }} data-testid="custody-snapshot">
            <Typography variant="subtitle2" component="p">
              Guardians linked: {snapshot.data.guardian_count}
            </Typography>
            <Box component="ul" sx={{ pl: 3, my: 1 }}>
              {snapshot.data.guardian_links.map((link, index) => (
                <li key={`${link.relationship}-${index}`}>
                  {link.relationship}: {link.can_pickup ? 'may collect' : 'may not collect'}
                  {link.custody_rights_recorded ? ', custody rights recorded' : ''}
                </li>
              ))}
            </Box>
          </Box>
        )}
      </QueryStates>
      <Stack spacing={2}>
        <FormControlLabel
          control={
            <Checkbox
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
              disabled={frozen || !snapshot.data}
            />
          }
          label="I reviewed the current custody details above"
        />
        {touched && !reviewed && (
          <Typography variant="caption" color="error" role="alert">
            Confirm you reviewed the current custody details.
          </Typography>
        )}
        <RadioGroup
          aria-label="Decision"
          value={decision}
          onChange={(e) => setDecision(e.target.value as 'APPROVE' | 'REJECT')}
        >
          <FormControlLabel value="APPROVE" control={<Radio />} label="Approve" disabled={frozen} />
          <FormControlLabel value="REJECT" control={<Radio />} label="Reject" disabled={frozen} />
        </RadioGroup>
        <TextField
          label="Reason for the decision"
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
          <Button
            type="submit"
            variant="contained"
            disabled={!online || frozen || !snapshot.data || !decision}
            sx={{ minHeight: 48 }}
          >
            Record decision
          </Button>
        </Box>
      </Stack>
      <AttemptStatus
        outcome={attempt.outcome}
        successText={decided === 'REJECT' ? BOARDING_COPY.leaveRejected : BOARDING_COPY.leaveApprovedNotDeparted}
        retrying={decide.isPending}
        onRetry={() => lastInput && online && send(lastInput)}
        onStartAgain={attempt.reset}
      />
    </Box>
  );
}
