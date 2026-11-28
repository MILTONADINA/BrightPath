/**
 * FR-011 / FR-012: the ONE decision operation (approve, partly approve or
 * reject, always with a reason), bound to the request version the decider saw.
 * The server checks balance, separation of duties and conflicts; the dialog
 * only reports the coded result.
 */
import { useState } from 'react';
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
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  decideLeaveRequest,
  type LeaveDecisionOutcome,
  type LeaveErrorKind,
  type LeaveRequestView,
} from '@/lib/api/work-leave/leave';
import { LEAVE_ERROR_COPY, TARGET_SX, dayOf } from './leave-ui.helpers';
import { useLeaveAction } from './useLeaveAction';

/** Exact decimal days, matching the server DTO (no floating point). */
const DAYS = /^\d{1,3}(\.\d{1,2})?$/;

export interface LeaveDecisionDialogProps {
  request: LeaveRequestView | null;
  blocked: boolean;
  onClose: () => void;
  onDecided: () => void;
  onRefusal: (request: LeaveRequestView, kind: LeaveErrorKind) => void;
}

export function LeaveDecisionDialog({ request, blocked, onClose, onDecided, onRefusal }: LeaveDecisionDialogProps) {
  const [outcome, setOutcome] = useState<LeaveDecisionOutcome>('APPROVED');
  const [approvedDays, setApprovedDays] = useState('');
  const [reason, setReason] = useState('');
  const action = useLeaveAction();

  const partialValid = outcome !== 'PARTLY_APPROVED' || DAYS.test(approvedDays);
  const canSubmit =
    !blocked && !action.busy && request !== null && typeof request.version === 'number' && partialValid && reason.trim().length > 0;

  function close() {
    setOutcome('APPROVED');
    setApprovedDays('');
    setReason('');
    action.clear();
    onClose();
  }

  async function submit() {
    if (!request || typeof request.version !== 'number' || !canSubmit) return;
    const input = {
      expected_version: request.version,
      outcome,
      approved_days: outcome === 'PARTLY_APPROVED' ? approvedDays : undefined,
      reason: reason.trim(),
    };
    const result = await action.run(`${request.id}:${JSON.stringify(input)}`, (intentId) =>
      decideLeaveRequest(intentId, request.id, input),
    );
    if (result.ok) {
      close();
      onDecided();
    } else if (result.kind !== 'indeterminate' && result.kind !== 'invalid' && result.kind !== 'rate_limited') {
      onRefusal(request, result.kind);
      close();
    }
  }

  return (
    <Dialog open={request !== null} onClose={close} aria-labelledby="decide-title" fullWidth maxWidth="sm" slotProps={{ transition: { timeout: 0 } }}>
      <DialogTitle id="decide-title">Decide leave request</DialogTitle>
      <DialogContent>
        {request ? (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography>
              {request.category}: {dayOf(request.start_date)} to {dayOf(request.end_date)} ({request.days} days requested)
            </Typography>
            <FormControl component="fieldset">
              <FormLabel component="legend">Decision</FormLabel>
              <RadioGroup value={outcome} onChange={(e) => setOutcome(e.target.value as LeaveDecisionOutcome)}>
                <FormControlLabel sx={TARGET_SX} value="APPROVED" control={<Radio />} label="Approve" />
                <FormControlLabel sx={TARGET_SX} value="PARTLY_APPROVED" control={<Radio />} label="Approve part of it" />
                <FormControlLabel sx={TARGET_SX} value="REJECTED" control={<Radio />} label="Reject" />
              </RadioGroup>
            </FormControl>
            {outcome === 'PARTLY_APPROVED' ? (
              <TextField
                label="Days approved"
                helperText="For example 1.5. The rest of the request is not approved."
                value={approvedDays}
                onChange={(e) => setApprovedDays(e.target.value)}
                error={approvedDays !== '' && !DAYS.test(approvedDays)}
                slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 6 } }}
                required
              />
            ) : null}
            <TextField
              label="Reason"
              helperText="The requester sees this reason and can appeal."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              multiline
              minRows={2}
              required
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            {action.errorKind ? (
              <Alert severity={action.errorKind === 'indeterminate' ? 'warning' : 'error'} role="alert">
                {LEAVE_ERROR_COPY[action.errorKind]}
              </Alert>
            ) : null}
          </Stack>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button sx={TARGET_SX} onClick={close}>
          Close
        </Button>
        <Button sx={TARGET_SX} variant="contained" disabled={!canSubmit} onClick={() => void submit()}>
          {action.errorKind === 'indeterminate' ? 'Try again' : 'Record decision'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
