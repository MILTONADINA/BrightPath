/**
 * Record a clinical encounter (Feature 07, US-07.2). Online only and
 * single-flight; a lost response shows "Not confirmed" with a retry that
 * replays the same intent, so one visit keeps one encounter identity.
 * There is no prescription or dosage field: orders are a separate operation.
 */

import { useState, type FormEvent } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useRecordClinicalEncounter } from '@/hooks/clinical/useClinicalEncounters';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { isUuid } from '@/lib/clinical/clinical-paths';
import {
  ENCOUNTER_STATUS_LABELS,
  type EncounterStatus,
  type RecordEncounterInput,
} from '@/lib/clinical/clinical-types';
import {
  ClinicalOnlineOnlyBanner,
  ClinicalRefusalBanner,
} from '@/lib/clinical/ClinicalStateViews';

interface Props {
  open: boolean;
  onClose: () => void;
}

interface FormState {
  student_id: string;
  visit_date: string;
  complaint: string;
  status: EncounterStatus | '';
  diagnosis: string;
  treatment: string;
  notes: string;
}

const EMPTY: FormState = {
  student_id: '',
  visit_date: '',
  complaint: '',
  status: '',
  diagnosis: '',
  treatment: '',
  notes: '',
};

const optional = (value: string) => (value.trim() === '' ? undefined : value.trim());

export function toRecordEncounterInput(form: FormState): RecordEncounterInput | null {
  if (!isUuid(form.student_id) || form.visit_date === '' || form.status === '') return null;
  if (form.complaint.trim() === '') return null;
  return {
    student_id: form.student_id.trim(),
    visit_date: form.visit_date,
    complaint: form.complaint.trim(),
    status: form.status,
    diagnosis: optional(form.diagnosis),
    treatment: optional(form.treatment),
    notes: optional(form.notes),
  };
}

export default function EncounterRecordDialog({ open, onClose }: Props) {
  const online = useOnlineStatus();
  const record = useRecordClinicalEncounter();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [lastInput, setLastInput] = useState<RecordEncounterInput | null>(null);
  const input = toRecordEncounterInput(form);

  const set = (key: keyof FormState) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const close = () => {
    if (record.isPending) return;
    record.reset();
    setForm(EMPTY);
    setTouched(false);
    setLastInput(null);
    onClose();
  };

  const submit = (payload: RecordEncounterInput) => {
    setLastInput(payload);
    record.mutate(payload, { onSuccess: close });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!input || !online || record.isPending) return;
    submit(input);
  };

  const learnerInvalid = touched && !isUuid(form.student_id);

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="record-visit-title">
      <form onSubmit={onSubmit} noValidate>
        <DialogTitle id="record-visit-title">Record visit</DialogTitle>
        <DialogContent>
          <ClinicalOnlineOnlyBanner online={online} />
          {record.error && (
            <ClinicalRefusalBanner
              error={record.error}
              onRetry={lastInput && online ? () => submit(lastInput) : undefined}
            />
          )}
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Learner record ID"
              value={form.student_id}
              onChange={set('student_id')}
              required
              error={learnerInvalid}
              helperText={learnerInvalid ? 'Enter the learner record ID.' : ' '}
              inputProps={{ autoComplete: 'off', spellCheck: false }}
            />
            <TextField
              label="Visit date"
              type="date"
              value={form.visit_date}
              onChange={set('visit_date')}
              required
              error={touched && form.visit_date === ''}
              helperText={touched && form.visit_date === '' ? 'Choose the visit date.' : ' '}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Reason for visit"
              value={form.complaint}
              onChange={set('complaint')}
              required
              multiline
              minRows={2}
              error={touched && form.complaint.trim() === ''}
              helperText={touched && form.complaint.trim() === '' ? 'Enter the reason for the visit.' : ' '}
              inputProps={{ maxLength: 500 }}
            />
            <TextField
              select
              label="Status"
              value={form.status}
              onChange={set('status')}
              required
              error={touched && form.status === ''}
              helperText={touched && form.status === '' ? 'Choose a status.' : ' '}
            >
              {(Object.keys(ENCOUNTER_STATUS_LABELS) as EncounterStatus[]).map((status) => (
                <MenuItem key={status} value={status}>
                  {ENCOUNTER_STATUS_LABELS[status]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Assessment (clinician)"
              value={form.diagnosis}
              onChange={set('diagnosis')}
              multiline
              minRows={2}
              helperText="Leave blank if not assessed. Blank is shown as Not recorded."
              inputProps={{ maxLength: 1000 }}
            />
            <TextField
              label="Care given (clinician)"
              value={form.treatment}
              onChange={set('treatment')}
              multiline
              minRows={2}
              helperText="Leave blank if not recorded. Blank never means no care was given."
              inputProps={{ maxLength: 1000 }}
            />
            <TextField
              label="Notes"
              value={form.notes}
              onChange={set('notes')}
              multiline
              minRows={2}
              inputProps={{ maxLength: 1000 }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={record.isPending} sx={{ minHeight: 48 }}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!online || record.isPending}
            sx={{ minHeight: 48 }}
          >
            {record.isPending ? 'Saving…' : 'Save visit'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
