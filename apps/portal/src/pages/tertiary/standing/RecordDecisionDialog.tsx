/**
 * FR-023 / US-90.12: record a reasoned, appealable standing decision. The deciding actor
 * chooses the code; the form has no GPA input and nothing pre-fills a code from a GPA.
 * MUI Dialog traps focus while open and restores it to the trigger on close.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  STANDING_CODES,
  type StandingCode,
  type StandingDecision,
} from '@/lib/api/academic-decisions';
import { useIntentId, useRecordStandingDecision } from '@/hooks/useAcademicDecisions';
import { DecisionErrorNotice } from './decision-states';
import { STANDING_CODE_LABELS, localInputToIso } from './standing-labels';

interface Props {
  open: boolean;
  studentId: string;
  online: boolean;
  onClose: () => void;
  onRecorded: (decision: StandingDecision) => void;
}

const EMPTY = {
  standing_code: '' as StandingCode | '',
  programme_rule_ref: '',
  evidence_ref: '',
  reason: '',
  notice_issued_at: '',
  appeal_deadline: '',
};

export function validateDecisionForm(form: typeof EMPTY): string | null {
  if (!form.standing_code) return 'Choose the decided standing.';
  if (!form.programme_rule_ref.trim()) return 'State the programme rule the decision applies.';
  if (!form.evidence_ref.trim()) return 'Reference the evidence relied on.';
  if (!form.reason.trim()) return 'Give the reason for the decision.';
  const notice = localInputToIso(form.notice_issued_at);
  const deadline = localInputToIso(form.appeal_deadline);
  if (!notice) return 'Record when notice was issued.';
  if (!deadline) return 'Set the appeal deadline.';
  if (new Date(deadline).getTime() <= new Date(notice).getTime()) {
    return 'The appeal deadline must be after the notice.';
  }
  return null;
}

export function RecordDecisionDialog({ open, studentId, online, onClose, onRecorded }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [validation, setValidation] = useState<string | null>(null);
  const [intentId, renewIntent] = useIntentId();
  const mutation = useRecordStandingDecision();

  const set = (key: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const close = () => {
    setForm(EMPTY);
    setValidation(null);
    mutation.reset();
    renewIntent();
    onClose();
  };

  const submit = () => {
    const problem = validateDecisionForm(form);
    setValidation(problem);
    if (problem || !online) return;
    mutation.mutate(
      {
        intentId,
        input: {
          student_id: studentId,
          standing_code: form.standing_code as StandingCode,
          programme_rule_ref: form.programme_rule_ref.trim(),
          evidence_ref: form.evidence_ref.trim(),
          reason: form.reason.trim(),
          notice_issued_at: localInputToIso(form.notice_issued_at) as string,
          appeal_deadline: localInputToIso(form.appeal_deadline) as string,
        },
      },
      {
        onSuccess: (row) => {
          onRecorded(row);
          close();
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : close} fullWidth maxWidth="sm"
      aria-labelledby="record-standing-title">
      <DialogTitle id="record-standing-title">Record standing decision</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Standing is a reasoned decision under the programme rule. It is never set from a
            GPA, and the learner can appeal until the deadline.
          </Typography>
          <TextField select required label="Decided standing" value={form.standing_code}
            onChange={set('standing_code')} inputProps={{ 'data-testid': 'standing-code' }}>
            {STANDING_CODES.map((code) => (
              <MenuItem key={code} value={code}>{STANDING_CODE_LABELS[code]}</MenuItem>
            ))}
          </TextField>
          <TextField required label="Programme rule" value={form.programme_rule_ref}
            onChange={set('programme_rule_ref')} inputProps={{ maxLength: 200 }} />
          <TextField required label="Evidence reference" value={form.evidence_ref}
            onChange={set('evidence_ref')} inputProps={{ maxLength: 500 }} />
          <TextField required multiline minRows={3} label="Reason" value={form.reason}
            onChange={set('reason')} inputProps={{ maxLength: 2000 }} />
          <TextField required type="datetime-local" label="Notice issued at" value={form.notice_issued_at}
            onChange={set('notice_issued_at')} InputLabelProps={{ shrink: true }} />
          <TextField required type="datetime-local" label="Appeal deadline" value={form.appeal_deadline}
            onChange={set('appeal_deadline')} InputLabelProps={{ shrink: true }} />
          {validation && <Typography role="alert" color="error" variant="body2">{validation}</Typography>}
          {!online && (
            <Typography role="alert" color="warning.main" variant="body2">
              You are offline. A decision can be recorded only online.
            </Typography>
          )}
          {mutation.error && <DecisionErrorNotice error={mutation.error} onRetry={submit} />}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={mutation.isPending || !online}>
          {mutation.isPending ? 'Recording…' : 'Record decision'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
