// FR-006 periodic check-in (participant or reviewer). Evidence is retained by
// the backend under the safeguarding retention policy; the form never asks
// for or shows either party's contact details.

import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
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
  recordMentorshipCheckIn,
  type MentorshipCheckInInput,
  type MentorshipCheckInRecord,
  type MentorshipCheckInStatus,
} from '@/lib/api/alumni-mentorship';
import type { MentorshipError } from './mentorship-errors';
import { MentorshipErrorAlert } from './mentorship-ui';
import { CONTROL_SX, TARGET_SX } from './mentorship-ui.helpers';
import { useMentorshipIntent } from './useMentorshipIntent';

interface Props {
  relationshipId: string;
  disabled: boolean;
  onRecorded: (record: MentorshipCheckInRecord) => void;
  onError: (error: MentorshipError) => void;
}

function localDateTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function MentorshipCheckInForm({ relationshipId, disabled, onRecorded, onError }: Props) {
  const [status, setStatus] = useState<MentorshipCheckInStatus | ''>('');
  const [occurredAt, setOccurredAt] = useState(() => localDateTime(new Date()));
  const send = useMemo(
    () => (input: MentorshipCheckInInput, intentId: string) =>
      recordMentorshipCheckIn(relationshipId, input, intentId),
    [relationshipId],
  );
  const intent = useMentorshipIntent(send);
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';
  const occurredMs = Date.parse(occurredAt);
  const validTime = !Number.isNaN(occurredMs) && occurredMs <= Date.now() + 60_000;
  const canSubmit = !disabled && !busy && !checking && status !== '' && validTime;

  const handle = (out: Awaited<ReturnType<typeof intent.submit>>) => {
    if (out.result) {
      onRecorded(out.result);
      setStatus('');
      setOccurredAt(localDateTime(new Date()));
    } else if (out.error && out.error.kind !== 'network') {
      onError(out.error);
    }
  };

  const submit = async () => {
    if (!canSubmit || !status) return;
    handle(await intent.submit({ status, occurred_at: new Date(occurredMs).toISOString() }));
  };

  return (
    <Box component="section" aria-labelledby="mentorship-checkin-title">
      <Typography id="mentorship-checkin-title" component="h2" variant="h6" sx={{ mb: 1 }}>
        Record a check-in
      </Typography>
      <Stack spacing={2}>
        <FormControl component="fieldset" required disabled={disabled || busy || checking}>
          <FormLabel id="mentorship-checkin-status" component="legend">
            How is the relationship going?
          </FormLabel>
          <RadioGroup
            row
            aria-labelledby="mentorship-checkin-status"
            name="mentorship-checkin-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as MentorshipCheckInStatus)}
            sx={CONTROL_SX}
          >
            <FormControlLabel value="OK" control={<Radio />} label="Going well" />
            <FormControlLabel value="CONCERN" control={<Radio />} label="There is a concern" />
          </RadioGroup>
          {status === 'CONCERN' && (
            <FormHelperText>
              A check-in does not alert the safeguarding team. Use &quot;Report a concern&quot; to
              send it to safeguarding.
            </FormHelperText>
          )}
        </FormControl>
        <TextField
          label="When did the check-in happen?"
          type="datetime-local"
          required
          value={occurredAt}
          disabled={disabled || busy || checking}
          onChange={(e) => setOccurredAt(e.target.value)}
          error={!validTime}
          helperText={validTime ? 'Required.' : 'Enter a date and time that is not in the future.'}
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ maxWidth: 320 }}
        />
        {busy && (
          <Typography role="status" variant="body2">
            Saving the check-in.
          </Typography>
        )}
        {checking && (
          <Alert severity="warning" role="alert">
            We could not confirm whether the check-in was saved. Check its status: this sends the
            same check-in again and can never record it twice.
          </Alert>
        )}
        {intent.error && !checking && <MentorshipErrorAlert error={intent.error} />}
        <Box>
          {checking ? (
            <Button
              variant="contained"
              sx={TARGET_SX}
              onClick={() => { void intent.checkStatus().then(handle); }}
            >
              Check status
            </Button>
          ) : (
            <Button variant="contained" sx={TARGET_SX} disabled={!canSubmit} onClick={() => { void submit(); }}>
              Record check-in
            </Button>
          )}
        </Box>
      </Stack>
    </Box>
  );
}
