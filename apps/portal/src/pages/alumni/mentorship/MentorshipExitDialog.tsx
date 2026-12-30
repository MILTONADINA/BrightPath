// FR-006 safe exit or reassignment (participant or reviewer). Neutral
// wording; no contact details. REASSIGN reopens the learner request on the
// server so another mentor can be proposed and reviewed.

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
  FormLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  exitMentorshipRelationship,
  MENTORSHIP_EXIT_REASONS,
  type MentorshipExitInput,
  type MentorshipExitMode,
  type MentorshipExitReason,
  type MentorshipExitRecord,
} from '@/lib/api/alumni-mentorship';
import type { MentorshipError } from './mentorship-errors';
import { MentorshipErrorAlert } from './mentorship-ui';
import { CONTROL_SX, TARGET_SX } from './mentorship-ui.helpers';
import { useMentorshipIntent } from './useMentorshipIntent';

const EXIT_REASON_LABEL: Record<MentorshipExitReason, string> = {
  PARTICIPANT_WITHDREW: 'A participant chose to withdraw',
  CONFLICT_FOUND: 'A conflict was found',
  ELIGIBILITY_CHANGED: 'Eligibility changed',
  WINDOW_ENDED: 'The agreed period has ended',
  OTHER: 'Another reason',
};

interface Props {
  relationshipId: string;
  onClose: () => void;
  onEnded: (record: MentorshipExitRecord) => void;
  onError: (error: MentorshipError) => void;
}

export default function MentorshipExitDialog({ relationshipId, onClose, onEnded, onError }: Props) {
  const [mode, setMode] = useState<MentorshipExitMode | ''>('');
  const [reason, setReason] = useState<MentorshipExitReason | ''>('');
  const send = useMemo(
    () => (input: MentorshipExitInput, intentId: string) =>
      exitMentorshipRelationship(relationshipId, input, intentId),
    [relationshipId],
  );
  const intent = useMentorshipIntent(send);
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';
  const locked = busy || checking;
  const valid = mode !== '' && reason !== '';

  const handle = (out: Awaited<ReturnType<typeof intent.submit>>) => {
    if (out.result) onEnded(out.result);
    else if (out.error && out.error.kind !== 'network') onError(out.error);
  };

  const submit = async () => {
    if (!valid || locked || !mode || !reason) return;
    handle(await intent.submit({ mode, reason_code: reason }));
  };

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      disableRestoreFocus
      fullWidth
      maxWidth="sm"
      aria-labelledby="mentorship-exit-title"
    >
      <DialogTitle id="mentorship-exit-title">End or reassign this relationship</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2">
            Ending a relationship is safe for both people: neither person&apos;s contact details
            are shared, and the safeguarding record is kept.
          </Typography>
          <FormControl component="fieldset" required disabled={locked}>
            <FormLabel id="mentorship-exit-mode" component="legend">
              What should happen?
            </FormLabel>
            <RadioGroup
              aria-labelledby="mentorship-exit-mode"
              name="mentorship-exit-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as MentorshipExitMode)}
              sx={CONTROL_SX}
            >
              <FormControlLabel value="EXIT" control={<Radio />} label="End the relationship" />
              <FormControlLabel
                value="REASSIGN"
                control={<Radio />}
                label="End it and look for another mentor"
              />
            </RadioGroup>
          </FormControl>
          <TextField
            select
            label="Reason"
            required
            value={reason}
            disabled={locked}
            onChange={(e) => setReason(e.target.value as MentorshipExitReason)}
          >
            {MENTORSHIP_EXIT_REASONS.map((r) => (
              <MenuItem key={r} value={r} sx={{ minHeight: 48 }}>
                {EXIT_REASON_LABEL[r]}
              </MenuItem>
            ))}
          </TextField>
          {busy && (
            <Typography role="status" variant="body2">
              Ending the relationship.
            </Typography>
          )}
          {checking && (
            <Alert severity="warning" role="alert">
              We could not confirm whether the relationship was ended. Check its status: this sends
              the same request again and can never apply it twice.
            </Alert>
          )}
          {intent.error && !checking && <MentorshipErrorAlert error={intent.error} />}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy} sx={TARGET_SX}>
          {checking ? 'Close' : 'Cancel'}
        </Button>
        {checking ? (
          <Button
            variant="contained"
            sx={TARGET_SX}
            onClick={() => { void intent.checkStatus().then(handle); }}
          >
            Check status
          </Button>
        ) : (
          <Button variant="contained" sx={TARGET_SX} disabled={!valid || busy} onClick={() => { void submit(); }}>
            Confirm
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
