/**
 * Record a leave request (POST /boarding/leave-requests). Recording a request
 * grants nothing: the screen says so on success, and the requested times are
 * only a request until an approver decides (US-06.5, FR-005).
 */

import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useCreateLeaveRequest } from '@/hooks/useBoarding/use-leave-decision';
import type { CreateLeaveRequestInput } from '@/lib/api/boarding/leave-decisions';
import { AttemptStatus } from './AttemptStatus';
import { BOARDING_COPY } from './messages';
import { isUuid, localInputToIso } from './format';
import { useIntentAttempt } from './useIntentAttempt';

export function LeaveRequestForm({ online }: { online: boolean }) {
  const create = useCreateLeaveRequest();
  const attempt = useIntentAttempt();
  const [learnerId, setLearnerId] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [destination, setDestination] = useState('');
  const [touched, setTouched] = useState(false);
  const [lastInput, setLastInput] = useState<CreateLeaveRequestInput | null>(null);

  const startIso = localInputToIso(start);
  const endIso = localInputToIso(end);
  const learnerError = touched && !isUuid(learnerId) ? 'Enter the learner ID' : '';
  const rangeError =
    touched && (!startIso || !endIso || endIso <= startIso) ? 'Enter a start and a later end' : '';
  const reasonError = touched && !reason.trim() ? 'A reason is required' : '';
  const valid = isUuid(learnerId) && !!startIso && !!endIso && endIso > startIso && !!reason.trim();

  const send = (input: CreateLeaveRequestInput) => {
    setLastInput(input);
    create.mutate(
      { input, intent: attempt.take() },
      { onSuccess: () => attempt.succeed(), onError: (error) => attempt.fail(error) },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!valid || !online || create.isPending || attempt.locked) return;
    send({
      student_id: learnerId.trim(),
      leave_start: startIso as string,
      leave_end: endIso as string,
      reason: reason.trim(),
      ...(destination.trim() ? { destination: destination.trim() } : {}),
    });
  };

  const frozen = create.isPending || attempt.locked;
  return (
    <Box component="form" noValidate onSubmit={submit} aria-labelledby="leave-request-heading">
      <Typography id="leave-request-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Record a leave request
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        A request, a parent message or a requested time does not grant leave. An approver decides.
      </Typography>
      <Stack spacing={2}>
        <TextField
          label="Learner ID"
          value={learnerId}
          onChange={(e) => setLearnerId(e.target.value)}
          error={!!learnerError}
          helperText={learnerError || ' '}
          disabled={frozen}
          required
        />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            label="Requested leave start"
            type="datetime-local"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            disabled={frozen}
            required
            fullWidth
          />
          <TextField
            label="Requested leave end"
            type="datetime-local"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            error={!!rangeError}
            helperText={rangeError || ' '}
            disabled={frozen}
            required
            fullWidth
          />
        </Stack>
        <TextField
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={!!reasonError}
          helperText={reasonError || ' '}
          disabled={frozen}
          required
          multiline
          minRows={2}
        />
        <TextField
          label="Destination (optional)"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 255 } }}
          disabled={frozen}
        />
        <Box>
          <Button type="submit" variant="contained" disabled={!online || frozen} sx={{ minHeight: 48 }}>
            Record request
          </Button>
        </Box>
      </Stack>
      <AttemptStatus
        outcome={attempt.outcome}
        successText={BOARDING_COPY.leaveRequestRecorded}
        retrying={create.isPending}
        onRetry={() => lastInput && online && send(lastInput)}
        onStartAgain={attempt.reset}
      />
    </Box>
  );
}
