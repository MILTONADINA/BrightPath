/**
 * Record a medication order (Feature 07, US-07.3). A separate screen from
 * administration: recording an order never records a dose (FR-001).
 *
 * The order is entered here only, by an authorized prescriber. The screen
 * reads nothing from a visit, a parent message or an earlier administration
 * (no prefill from route or query parameters), and it has no dosage field:
 * the dose is the prescriber's approved dosing statement, referenced by id.
 * The software never invents a dosage (FR-003). Online only.
 */

import { useState, type FormEvent } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRecordClinicalMedicationOrder } from '@/hooks/clinical/useClinicalMedication';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { isClinicalOperationAdmitted } from '@/lib/clinical/clinical-release-gate';
import { clinicalPaths, isUuid } from '@/lib/clinical/clinical-paths';
import type { RecordMedicationOrderInput } from '@/lib/clinical/clinical-types';
import { UNKNOWN } from '@/lib/clinical/clinical-unknown-state';
import {
  ClinicalDenied,
  ClinicalNotAvailable,
  ClinicalOnlineOnlyBanner,
  ClinicalRefusalBanner,
} from '@/lib/clinical/ClinicalStateViews';

type FormState = RecordMedicationOrderInput;

const EMPTY: FormState = {
  learner_id: '',
  medication_ref: '',
  dose_instruction_ref: '',
  safety_review_ref: '',
};

const REF_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;
const isRef = (value: string) => REF_PATTERN.test(value.trim());

export function toOrderInput(form: FormState): RecordMedicationOrderInput | null {
  if (!isUuid(form.learner_id)) return null;
  if (!isRef(form.medication_ref) || !isRef(form.dose_instruction_ref)) return null;
  if (!isRef(form.safety_review_ref)) return null;
  return {
    learner_id: form.learner_id.trim(),
    medication_ref: form.medication_ref.trim(),
    dose_instruction_ref: form.dose_instruction_ref.trim(),
    safety_review_ref: form.safety_review_ref.trim(),
  };
}

export default function MedicationOrderPage() {
  const online = useOnlineStatus();
  const order = useRecordClinicalMedicationOrder();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [lastInput, setLastInput] = useState<RecordMedicationOrderInput | null>(null);
  const admitted = isClinicalOperationAdmitted('clinical-medication-order');
  const administerAdmitted = isClinicalOperationAdmitted('clinical-medication-administration');

  if (!admitted) {
    return (
      <Box sx={{ p: 3 }}>
        <ClinicalNotAvailable />
      </Box>
    );
  }

  const input = toOrderInput(form);
  const set = (key: keyof FormState) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = (payload: RecordMedicationOrderInput) => {
    setLastInput(payload);
    order.mutate(payload);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!input || !online || order.isPending) return;
    submit(input);
  };

  const startAnother = () => {
    order.reset();
    setForm(EMPTY);
    setTouched(false);
    setLastInput(null);
  };

  const err = (ok: boolean, message: string) => ({
    error: touched && !ok,
    helperText: touched && !ok ? message : ' ',
  });

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 2, maxWidth: 720 }}>
      <Typography variant="h4" component="h1">
        Record a medication order
      </Typography>
      <Alert severity="info" role="note">
        Recording an order does not record a dose. Doses are recorded separately, against the
        current order.
      </Alert>
      <ClinicalOnlineOnlyBanner online={online} />

      {order.isSuccess ? (
        <Paper variant="outlined" sx={{ p: 2 }} role="status" aria-live="polite">
          <Typography variant="h6" component="h2">
            Order recorded
          </Typography>
          <Typography>
            Version {order.data.version ?? UNKNOWN}. No dose has been recorded for this order.
          </Typography>
          <Stack direction="row" spacing={2} sx={{ mt: 2, flexWrap: 'wrap' }}>
            {administerAdmitted && (
              <Button
                component={RouterLink}
                to={clinicalPaths.medicationAdministration(order.data.id)}
                variant="outlined"
                sx={{ minHeight: 48 }}
              >
                Go to dose recording
              </Button>
            )}
            <Button onClick={startAnother} sx={{ minHeight: 48 }}>
              Record another order
            </Button>
          </Stack>
        </Paper>
      ) : (
        <Paper variant="outlined" sx={{ p: 2 }}>
          {order.error?.kind === 'denied' ? (
            <ClinicalDenied />
          ) : order.error?.kind === 'not_available' ? (
            <ClinicalNotAvailable />
          ) : order.error ? (
            <ClinicalRefusalBanner
              error={order.error}
              onRetry={lastInput && online ? () => submit(lastInput) : undefined}
            />
          ) : null}
          <form onSubmit={onSubmit} noValidate aria-label="Medication order">
            <Stack spacing={2}>
              <TextField
                label="Learner record ID"
                value={form.learner_id}
                onChange={set('learner_id')}
                required
                inputProps={{ autoComplete: 'off', spellCheck: false }}
                {...err(isUuid(form.learner_id), 'Enter the exact learner record ID.')}
              />
              <TextField
                label="Medication catalogue reference"
                value={form.medication_ref}
                onChange={set('medication_ref')}
                required
                inputProps={{ maxLength: 64, autoComplete: 'off' }}
                {...err(isRef(form.medication_ref), 'Enter the medication catalogue reference.')}
              />
              <TextField
                label="Prescriber dosing statement reference"
                value={form.dose_instruction_ref}
                onChange={set('dose_instruction_ref')}
                required
                inputProps={{ maxLength: 64, autoComplete: 'off' }}
                {...err(
                  isRef(form.dose_instruction_ref),
                  'Enter the reference of the prescriber’s approved dosing statement.',
                )}
              />
              <TextField
                label="Reviewed safety input reference"
                value={form.safety_review_ref}
                onChange={set('safety_review_ref')}
                required
                inputProps={{ maxLength: 64, autoComplete: 'off' }}
                {...err(isRef(form.safety_review_ref), 'Enter the reviewed safety input reference.')}
              />
              <Typography variant="body2" color="text.secondary">
                There is no dose field. The dose is the one in the prescriber’s approved dosing
                statement; BrightPath never suggests or fills in a dose.
              </Typography>
              <Box>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={!online || order.isPending}
                  sx={{ minHeight: 48 }}
                >
                  {order.isPending ? 'Saving…' : 'Record order'}
                </Button>
              </Box>
            </Stack>
          </form>
        </Paper>
      )}
    </Box>
  );
}
