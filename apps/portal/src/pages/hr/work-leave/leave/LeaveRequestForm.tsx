/**
 * FR-011: the self-service leave request form. Leave types come only from the
 * school's effective signed policy version; with no readable policy the form
 * is disabled and says why (no hard-coded types, no default days). Days are
 * derived by the server. Evidence is a typed reference or "I will provide this
 * to HR" (no file upload, no document URL).
 */
import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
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
  createLeaveRequest,
  type LeaveErrorKind,
  type LeavePolicyType,
  type LeaveRequestView,
} from '@/lib/api/work-leave/leave';
import { LEAVE_ERROR_COPY, TARGET_SX } from './leave-ui.helpers';
import { useLeaveAction } from './useLeaveAction';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const EVIDENCE_REF = /^[A-Za-z0-9._:-]{1,120}$/;

export interface LeaveRequestFormProps {
  /** null = the effective policy is not readable, so no type can be offered. */
  leaveTypes: LeavePolicyType[] | null;
  /** Offline or operation disabled: nothing may be sent. */
  blocked: boolean;
  onSubmitted: (row: LeaveRequestView) => void;
  onRefusal: (kind: LeaveErrorKind) => void;
}

export function LeaveRequestForm({ leaveTypes, blocked, onSubmitted, onRefusal }: LeaveRequestFormProps) {
  const [typeCode, setTypeCode] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [halfDay, setHalfDay] = useState(false);
  const [reason, setReason] = useState('');
  const [evidenceMode, setEvidenceMode] = useState<'reference' | 'hr'>('hr');
  const [evidenceRef, setEvidenceRef] = useState('');
  const action = useLeaveAction();

  const type = useMemo(() => leaveTypes?.find((t) => t.code === typeCode) ?? null, [leaveTypes, typeCode]);
  const needsEvidence = Boolean(type?.evidence_category);
  const halfDayAllowed = Boolean(type?.half_days_allowed) && start !== '' && start === end;
  const datesValid = DAY.test(start) && DAY.test(end) && end >= start;
  const evidenceValid = !needsEvidence || evidenceMode === 'hr' || EVIDENCE_REF.test(evidenceRef);
  const canSubmit = !blocked && !action.busy && Boolean(type) && datesValid && evidenceValid && reason.length <= 500;

  if (!leaveTypes || leaveTypes.length === 0) {
    return (
      <Alert severity="info" role="status">
        Leave types are not available yet. Your school must publish its signed leave policy before leave can be
        requested here. No leave type or number of days is assumed.
      </Alert>
    );
  }

  const payload = {
    leave_type_code: typeCode,
    start_date: start,
    end_date: end,
    half_day: halfDayAllowed && halfDay ? true : undefined,
    reason,
    evidence:
      needsEvidence && evidenceMode === 'reference' && type?.evidence_category
        ? { category: type.evidence_category, evidence_ref: evidenceRef }
        : undefined,
  };

  async function submit() {
    if (!canSubmit) return;
    const result = await action.run(JSON.stringify(payload), (intentId) => createLeaveRequest(intentId, payload));
    if (result.ok) {
      setStart('');
      setEnd('');
      setHalfDay(false);
      setReason('');
      setEvidenceRef('');
      onSubmitted(result.value);
    } else {
      onRefusal(result.kind);
    }
  }

  return (
    <Stack
      component="form"
      spacing={2}
      aria-labelledby="leave-form-title"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Typography id="leave-form-title" variant="h6" component="h2">
        Request leave
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Your manager can see the type and dates of your leave, not the reason.
      </Typography>
      <TextField
        select
        label="Leave type"
        value={typeCode}
        onChange={(e) => {
          setTypeCode(e.target.value);
          setHalfDay(false);
        }}
        disabled={blocked}
        required
      >
        {leaveTypes.map((t) => (
          <MenuItem key={t.code} value={t.code} sx={TARGET_SX}>
            {t.code}
          </MenuItem>
        ))}
      </TextField>
      {type && type.notice_days > 0 ? (
        <Typography variant="body2">Your school asks for {type.notice_days} days of notice for this type.</Typography>
      ) : null}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          type="date"
          label="First day"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          disabled={blocked}
          required
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          type="date"
          label="Last day"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          disabled={blocked}
          required
          error={start !== '' && end !== '' && end < start}
          helperText={start !== '' && end !== '' && end < start ? 'The last day must be on or after the first day.' : ' '}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Stack>
      {halfDayAllowed ? (
        <FormControlLabel
          sx={TARGET_SX}
          control={<Checkbox checked={halfDay} onChange={(e) => setHalfDay(e.target.checked)} disabled={blocked} />}
          label="Half day"
        />
      ) : null}
      <TextField
        label="Reason (optional)"
        helperText="Seen only by you and the person who decides."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        disabled={blocked}
        multiline
        minRows={2}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
      {needsEvidence ? (
        <FormControl component="fieldset">
          <FormLabel component="legend">Supporting evidence</FormLabel>
          <RadioGroup value={evidenceMode} onChange={(e) => setEvidenceMode(e.target.value as 'reference' | 'hr')}>
            <FormControlLabel sx={TARGET_SX} value="hr" control={<Radio />} label="I will provide this to HR" disabled={blocked} />
            <FormControlLabel sx={TARGET_SX} value="reference" control={<Radio />} label="I have a reference number" disabled={blocked} />
          </RadioGroup>
          {evidenceMode === 'reference' ? (
            <TextField
              label="Evidence reference"
              helperText="A reference such as HR-PAPER-2026-0042. Do not upload files or paste links."
              value={evidenceRef}
              onChange={(e) => setEvidenceRef(e.target.value)}
              error={evidenceRef !== '' && !EVIDENCE_REF.test(evidenceRef)}
              disabled={blocked}
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
          ) : null}
          <Typography variant="body2" color="text.secondary">
            Evidence is kept apart from your leave record. Managers and payroll do not see it.
          </Typography>
        </FormControl>
      ) : null}
      {action.errorKind ? (
        <Alert severity={action.errorKind === 'indeterminate' ? 'warning' : 'error'} role="alert">
          {LEAVE_ERROR_COPY[action.errorKind]}
        </Alert>
      ) : null}
      <Button type="submit" variant="contained" disabled={!canSubmit} sx={TARGET_SX}>
        {action.errorKind === 'indeterminate' ? 'Try again' : 'Send request'}
      </Button>
    </Stack>
  );
}
