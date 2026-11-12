/**
 * Correct a clinical encounter as a new attributable version (Feature 07,
 * US-07.2). The correction is made against the version the author read; a
 * stale base answers a conflict and opens the version-conflict dialog. A
 * reason is required. Online only and single-flight.
 */

import { useEffect, useState, type FormEvent } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useCorrectClinicalEncounter } from '@/hooks/clinical/useClinicalEncounters';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  ENCOUNTER_STATUS_LABELS,
  type ClinicalEncounter,
  type CorrectEncounterInput,
  type EncounterStatus,
} from '@/lib/clinical/clinical-types';
import { clinicalStatusLabel, clinicalText } from '@/lib/clinical/clinical-unknown-state';
import {
  ClinicalOnlineOnlyBanner,
  ClinicalRefusalBanner,
} from '@/lib/clinical/ClinicalStateViews';
import EncounterVersionConflictDialog, { type ConflictRow } from './EncounterVersionConflictDialog';

interface Props {
  open: boolean;
  encounter: ClinicalEncounter;
  /** True while the current version is being re-read after a conflict. */
  reloading?: boolean;
  onClose: () => void;
}

type Editable = 'complaint' | 'status' | 'diagnosis' | 'treatment' | 'notes';
type FormState = Record<Editable, string> & { reason: string };

const LABELS: Record<Editable, string> = {
  complaint: 'Reason for visit',
  status: 'Status',
  diagnosis: 'Assessment',
  treatment: 'Care given',
  notes: 'Notes',
};
const EDITABLE: Editable[] = ['complaint', 'status', 'diagnosis', 'treatment', 'notes'];

function formFrom(encounter: ClinicalEncounter): FormState {
  return {
    complaint: encounter.complaint ?? '',
    status: typeof encounter.status === 'string' ? encounter.status : '',
    diagnosis: encounter.diagnosis ?? '',
    treatment: encounter.treatment ?? '',
    notes: encounter.notes ?? '',
    reason: '',
  };
}

const display = (key: Editable, value: string | null | undefined) =>
  key === 'status' ? clinicalStatusLabel(value, ENCOUNTER_STATUS_LABELS) : clinicalText(value);

/** Only changed fields are sent; the server keeps the rest of the version. */
export function toCorrectionInput(
  form: FormState,
  original: ClinicalEncounter,
  baseVersion: number,
): CorrectEncounterInput | null {
  if (form.reason.trim() === '') return null;
  const input: CorrectEncounterInput = { base_version: baseVersion, reason: form.reason.trim() };
  let changed = false;
  for (const key of EDITABLE) {
    const before = (original[key] as string | null | undefined) ?? '';
    const after = form[key].trim();
    if (after !== before.trim() && after !== '') {
      changed = true;
      if (key === 'status') input.status = after as EncounterStatus;
      else input[key] = after;
    }
  }
  return changed ? input : null;
}

export default function EncounterCorrectionDialog({
  open,
  encounter,
  reloading = false,
  onClose,
}: Props) {
  const online = useOnlineStatus();
  const correct = useCorrectClinicalEncounter(encounter.id);
  const [form, setForm] = useState<FormState>(() => formFrom(encounter));
  const [base, setBase] = useState<ClinicalEncounter>(encounter);
  const [touched, setTouched] = useState(false);
  const [lastInput, setLastInput] = useState<CorrectEncounterInput | null>(null);
  const [conflict, setConflict] = useState(false);

  // The base is fixed when the dialog opens: a background refetch never moves it.
  useEffect(() => {
    if (open) {
      setBase(encounter);
      setForm(formFrom(encounter));
      setTouched(false);
      setLastInput(null);
      setConflict(false);
      correct.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only on open
  }, [open]);

  const input = toCorrectionInput(form, base, base.version_no);
  const set = (key: keyof FormState) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const close = () => {
    if (correct.isPending) return;
    setConflict(false);
    onClose();
  };

  const submit = (payload: CorrectEncounterInput) => {
    setLastInput(payload);
    correct.mutate(payload, {
      onSuccess: close,
      onError: (error) => {
        if (error.kind === 'version_conflict') {
          setConflict(true);
          void correct.reloadCurrent();
        }
      },
    });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!input || !online || correct.isPending) return;
    submit(input);
  };

  const conflictRows: ConflictRow[] = EDITABLE.map((key) => ({
    label: LABELS[key],
    mine: display(key, form[key]),
    current: display(key, encounter[key] as string | null | undefined),
  }));

  const rebase = () => {
    // The author deliberately continues on the version just re-read.
    setBase(encounter);
    setConflict(false);
    correct.reset();
  };

  const reasonMissing = touched && form.reason.trim() === '';
  const nothingChanged = touched && form.reason.trim() !== '' && input === null;

  return (
    <>
      <Dialog
        open={open && !conflict}
        onClose={close}
        fullWidth
        maxWidth="sm"
        aria-labelledby="correct-visit-title"
      >
        <form onSubmit={onSubmit} noValidate>
          <DialogTitle id="correct-visit-title">
            Correct visit (from version {base.version_no})
          </DialogTitle>
          <DialogContent>
            <ClinicalOnlineOnlyBanner online={online} />
            {correct.error && correct.error.kind !== 'version_conflict' && (
              <ClinicalRefusalBanner
                error={correct.error}
                onRetry={lastInput && online ? () => submit(lastInput) : undefined}
              />
            )}
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label={LABELS.complaint}
                value={form.complaint}
                onChange={set('complaint')}
                multiline
                minRows={2}
                inputProps={{ maxLength: 500 }}
              />
              <TextField select label={LABELS.status} value={form.status} onChange={set('status')}>
                {(Object.keys(ENCOUNTER_STATUS_LABELS) as EncounterStatus[]).map((status) => (
                  <MenuItem key={status} value={status}>
                    {ENCOUNTER_STATUS_LABELS[status]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label={LABELS.diagnosis}
                value={form.diagnosis}
                onChange={set('diagnosis')}
                multiline
                minRows={2}
                inputProps={{ maxLength: 1000 }}
              />
              <TextField
                label={LABELS.treatment}
                value={form.treatment}
                onChange={set('treatment')}
                multiline
                minRows={2}
                inputProps={{ maxLength: 1000 }}
              />
              <TextField
                label={LABELS.notes}
                value={form.notes}
                onChange={set('notes')}
                multiline
                minRows={2}
                inputProps={{ maxLength: 1000 }}
              />
              <TextField
                label="Reason for correction"
                value={form.reason}
                onChange={set('reason')}
                required
                multiline
                minRows={2}
                error={reasonMissing || nothingChanged}
                helperText={
                  reasonMissing
                    ? 'Enter why this visit is being corrected.'
                    : nothingChanged
                      ? 'Change at least one field to save a correction.'
                      : 'Earlier versions are kept and stay visible to clinicians.'
                }
                inputProps={{ maxLength: 500 }}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={close} disabled={correct.isPending} sx={{ minHeight: 48 }}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={!online || correct.isPending}
              sx={{ minHeight: 48 }}
            >
              {correct.isPending ? 'Saving…' : 'Save correction'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
      <EncounterVersionConflictDialog
        open={open && conflict}
        rows={conflictRows}
        readVersion={base.version_no}
        currentVersion={encounter.version_no}
        reloading={reloading}
        onRebase={rebase}
        onDiscard={close}
      />
    </>
  );
}
