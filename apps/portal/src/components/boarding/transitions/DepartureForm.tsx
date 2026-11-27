/**
 * Record the actual departure of a learner on an approved leave (US-06.6,
 * FR-006). Approved leave is not a departure: this is a separate action with
 * an observed time and recipient evidence. The time field starts empty and is
 * never filled from the requested leave start.
 */

import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRecordDeparture } from '@/hooks/useBoarding/use-transitions';
import type { LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';
import type { RecordDepartureInput } from '@/lib/api/boarding/transitions';
import { AttemptStatus } from './AttemptStatus';
import { BOARDING_COPY } from './messages';
import { localInputToIso } from './format';
import { useAttemptSubmit } from './useAttemptSubmit';

export function DepartureForm({ leave, online }: { leave: LeaveRequestRow; online: boolean }) {
  const mutation = useRecordDeparture();
  const { attempt, submit, retry, frozen } = useAttemptSubmit<RecordDepartureInput>(mutation, online);
  const [departedAt, setDepartedAt] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [touched, setTouched] = useState(false);
  const departedIso = localInputToIso(departedAt);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!departedIso || !recipientName.trim() || !relationship.trim()) return;
    submit({
      leave_id: leave.id,
      departed_at: departedIso,
      recipient_name: recipientName.trim(),
      recipient_relationship: relationship.trim(),
    });
  };

  return (
    <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby="departure-heading">
      <Typography id="departure-heading" variant="h6" component="h3" sx={{ mb: 1 }}>
        Record departure
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {BOARDING_COPY.leaveApprovedNotDeparted} Record the departure only when the learner leaves.
      </Typography>
      <Stack spacing={2}>
        <TextField
          label="Departed at (observed)"
          type="datetime-local"
          value={departedAt}
          onChange={(e) => setDepartedAt(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          error={touched && !departedIso}
          helperText={touched && !departedIso ? 'Enter the time the learner actually left' : ' '}
          disabled={frozen}
          required
        />
        <TextField
          label="Received by (name)"
          value={recipientName}
          onChange={(e) => setRecipientName(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 255 } }}
          error={touched && !recipientName.trim()}
          helperText={touched && !recipientName.trim() ? 'Enter who received the learner' : ' '}
          disabled={frozen}
          required
        />
        <TextField
          label="Relationship to the learner"
          value={relationship}
          onChange={(e) => setRelationship(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 100 } }}
          error={touched && !relationship.trim()}
          helperText={touched && !relationship.trim() ? 'Enter the relationship' : ' '}
          disabled={frozen}
          required
        />
        <Box>
          <Button type="submit" variant="contained" disabled={!online || frozen} sx={{ minHeight: 48 }}>
            Record departure
          </Button>
        </Box>
      </Stack>
      <AttemptStatus
        outcome={attempt.outcome}
        successText={BOARDING_COPY.departureRecorded}
        retrying={mutation.isPending}
        onRetry={retry}
        onStartAgain={attempt.reset}
      />
    </Box>
  );
}
