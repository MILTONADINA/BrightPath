/**
 * Record the observed return of a departed learner (US-06.8, FR-008).
 *
 * The arrival time is what the house parent observed. It starts empty and is
 * never filled from the expected return time, which is shown separately as a
 * reference only. A departed leave past its expected return with no recorded
 * arrival is "overdue, not arrived": unknown, never absent or a conduct label.
 */

import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRecordReturn } from '@/hooks/useBoarding/use-transitions';
import type { LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';
import type { RecordReturnInput } from '@/lib/api/boarding/transitions';
import { AttemptStatus } from './AttemptStatus';
import { BOARDING_COPY } from './messages';
import { formatDateTime, isOverdueNotArrived, localInputToIso } from './format';
import { useAttemptSubmit } from './useAttemptSubmit';

export function ReturnForm({ leave, online }: { leave: LeaveRequestRow; online: boolean }) {
  const mutation = useRecordReturn();
  const { attempt, submit, retry, frozen } = useAttemptSubmit<RecordReturnInput>(mutation, online);
  const [arrivedAt, setArrivedAt] = useState('');
  const [touched, setTouched] = useState(false);
  const arrivedIso = localInputToIso(arrivedAt);
  const overdue = isOverdueNotArrived(leave);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!arrivedIso) return;
    submit({ leave_id: leave.id, arrived_at: arrivedIso });
  };

  return (
    <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby="return-heading">
      <Typography id="return-heading" variant="h6" component="h3" sx={{ mb: 1 }}>
        Record return
      </Typography>
      {overdue && (
        <Alert severity="warning" sx={{ mb: 2 }} data-testid="overdue-notice">
          {BOARDING_COPY.overdueReturn}
        </Alert>
      )}
      <Typography variant="body2" sx={{ mb: 2 }} data-testid="expected-return">
        Expected return (not an arrival): {formatDateTime(leave.leave_end)}
      </Typography>
      <Stack spacing={2}>
        <TextField
          label="Arrived at (observed)"
          type="datetime-local"
          value={arrivedAt}
          onChange={(e) => setArrivedAt(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          error={touched && !arrivedIso}
          helperText={touched && !arrivedIso ? 'Enter the time the learner actually arrived' : ' '}
          disabled={frozen}
          required
        />
        <Box>
          <Button type="submit" variant="contained" disabled={!online || frozen} sx={{ minHeight: 48 }}>
            Record return
          </Button>
        </Box>
      </Stack>
      <AttemptStatus
        outcome={attempt.outcome}
        successText={BOARDING_COPY.returnRecorded}
        retrying={mutation.isPending}
        onRetry={retry}
        onStartAgain={attempt.reset}
      />
    </Box>
  );
}
