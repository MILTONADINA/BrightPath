/**
 * Custody handover to a currently authorized recipient (US-06.7, FR-007).
 *
 * The recipient is named only by an explicit recipient authorization
 * reference; there is no guardian label, phone number or free-text recipient
 * field, so none of those can authorize a handover. The server rechecks the
 * authorization at commit. RECIPIENT_NOT_AUTHORIZED or DISPUTED shows the
 * human safety procedure; the screen never retries or proceeds on its own.
 */

import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRecordHandover } from '@/hooks/useBoarding/use-transitions';
import type { LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';
import type { RecordHandoverInput } from '@/lib/api/boarding/transitions';
import { AttemptStatus } from './AttemptStatus';
import { BOARDING_COPY } from './messages';
import { isUuid, localInputToIso } from './format';
import { useAttemptSubmit } from './useAttemptSubmit';

export function HandoverForm({ leave, online }: { leave: LeaveRequestRow; online: boolean }) {
  const mutation = useRecordHandover();
  const { attempt, submit, retry, frozen } = useAttemptSubmit<RecordHandoverInput>(mutation, online);
  const [authorizationRef, setAuthorizationRef] = useState('');
  const [handedOverAt, setHandedOverAt] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [touched, setTouched] = useState(false);
  const handedIso = localInputToIso(handedOverAt);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!isUuid(authorizationRef) || !handedIso || !evidenceRef.trim()) return;
    submit({
      leave_id: leave.id,
      recipient_authorization_id: authorizationRef.trim(),
      handed_over_at: handedIso,
      evidence_ref: evidenceRef.trim(),
    });
  };

  return (
    <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby="handover-heading">
      <Typography id="handover-heading" variant="h6" component="h3" sx={{ mb: 1 }}>
        Record handover
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Hand over only to a person with a current recipient authorization. A leave approval, a
        guardian label or a phone number is not enough.
      </Typography>
      <Stack spacing={2}>
        <TextField
          label="Recipient authorization reference"
          value={authorizationRef}
          onChange={(e) => setAuthorizationRef(e.target.value)}
          error={touched && !isUuid(authorizationRef)}
          helperText={
            touched && !isUuid(authorizationRef)
              ? 'Enter the reference from the recipient authorization record'
              : ' '
          }
          disabled={frozen}
          required
        />
        <TextField
          label="Handed over at (observed)"
          type="datetime-local"
          value={handedOverAt}
          onChange={(e) => setHandedOverAt(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          error={touched && !handedIso}
          helperText={touched && !handedIso ? 'Enter the time of the handover' : ' '}
          disabled={frozen}
          required
        />
        <TextField
          label="Evidence reference"
          value={evidenceRef}
          onChange={(e) => setEvidenceRef(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 255 } }}
          error={touched && !evidenceRef.trim()}
          helperText={
            touched && !evidenceRef.trim()
              ? 'Enter the evidence reference; no phone numbers'
              : 'No phone numbers or contact details'
          }
          disabled={frozen}
          required
        />
        <Box>
          <Button type="submit" variant="contained" disabled={!online || frozen} sx={{ minHeight: 48 }}>
            Record handover
          </Button>
        </Box>
      </Stack>
      <AttemptStatus
        outcome={attempt.outcome}
        successText={BOARDING_COPY.handoverRecorded}
        retrying={mutation.isPending}
        onRetry={retry}
        onStartAgain={attempt.reset}
      />
    </Box>
  );
}
