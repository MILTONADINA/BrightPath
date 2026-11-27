import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import {
  INSTITUTION_TYPES,
  INSTITUTION_TYPE_LABELS,
  type CreatedInstitution,
  type InstitutionType,
  createInstitution,
  newIntent,
} from './institutionsApi';
import { InstitutionLevelSelect } from '@/components/institution/InstitutionLevelSelect';
import { INSTITUTION_LEVELS, type InstitutionLevel } from '@/lib/constants/institution-levels';
import { type InstitutionErrorState, institutionErrorState } from './institutionErrors';
import { InstitutionStateNotice } from './InstitutionStateNotice';

export const TYPE_NOTE = 'Choosing a type does not turn on features';
const STEPS = ['Details', 'Review', 'Done'];

interface Props {
  parentOrganizationId?: string;
  onCreated?: (institution: CreatedInstitution) => void;
}

/** US-62.2 setup wizard: type is classification only; one leaf + one profile. */
export function InstitutionSetupWizard({ parentOrganizationId, onCreated }: Props) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [type, setType] = useState<InstitutionType | ''>('');
  const [level, setLevel] = useState<InstitutionLevel | ''>('');
  const [localLabel, setLocalLabel] = useState('');
  const [intent, setIntent] = useState<ReturnType<typeof newIntent> | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<InstitutionErrorState | null>(null);
  const [created, setCreated] = useState<CreatedInstitution | null>(null);

  const detailsValid = name.trim().length > 0 && type !== '' && level !== '';

  const toReview = () => {
    setIntent(newIntent());
    setFailure(null);
    setStep(1);
  };

  const submit = async () => {
    if (!intent || type === '' || level === '') return;
    setSaving(true);
    setFailure(null);
    try {
      const result = await createInstitution(
        {
          name: name.trim(),
          institution_type: type,
          institution_level: level,
          ...(localLabel.trim() ? { local_label: localLabel.trim() } : {}),
          ...(parentOrganizationId ? { parent_organization_id: parentOrganizationId } : {}),
        },
        intent,
      );
      setCreated(result);
      setStep(2);
      onCreated?.(result);
    } catch (error) {
      setFailure(institutionErrorState(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="section" aria-labelledby="institution-setup-title" sx={{ maxWidth: 640 }}>
      <Typography id="institution-setup-title" variant="h5" component="h2" sx={{ mb: 2 }}>
        Set up an institution
      </Typography>
      <Stepper activeStep={step} sx={{ mb: 3 }}>
        {STEPS.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>

      {failure && <Box sx={{ mb: 2 }}><InstitutionStateNotice state={failure} /></Box>}

      {step === 0 && (
        <Stack spacing={2}>
          <TextField label="Institution name" value={name} onChange={(e) => setName(e.target.value)} required inputProps={{ maxLength: 255 }} />
          <TextField
            select
            label="Institution type"
            value={type}
            onChange={(e) => setType(e.target.value as InstitutionType)}
            required
            helperText={TYPE_NOTE}
          >
            {INSTITUTION_TYPES.map((t) => (
              <MenuItem key={t} value={t}>{INSTITUTION_TYPE_LABELS[t]}</MenuItem>
            ))}
          </TextField>
          <InstitutionLevelSelect id="institution-level" value={level} onChange={setLevel} />
          <TextField
            label="Local name for this type (optional)"
            value={localLabel}
            onChange={(e) => setLocalLabel(e.target.value)}
            inputProps={{ maxLength: 120 }}
          />
          <Alert severity="info">{TYPE_NOTE}. Each feature is turned on separately.</Alert>
          <Box>
            <Button variant="contained" disabled={!detailsValid} onClick={toReview}>Continue</Button>
          </Box>
        </Stack>
      )}

      {step === 1 && type !== '' && (
        <Stack spacing={2}>
          <Typography>
            This creates <strong>one institution</strong> named “{name.trim()}” and <strong>one school profile</strong> for it.
          </Typography>
          <Typography>Type: {INSTITUTION_TYPE_LABELS[type]}{localLabel.trim() ? ` (${localLabel.trim()})` : ''}</Typography>
          <Typography>Level: {INSTITUTION_LEVELS.find((l) => l.value === level)?.label}</Typography>
          <Alert severity="info">{TYPE_NOTE}.</Alert>
          <Stack direction="row" spacing={1}>
            <Button onClick={() => setStep(0)} disabled={saving}>Back</Button>
            <Button variant="contained" onClick={() => { void submit(); }} disabled={saving} startIcon={saving ? <CircularProgress size={16} /> : undefined}>
              {saving ? 'Creating…' : 'Create institution'}
            </Button>
          </Stack>
        </Stack>
      )}

      {step === 2 && created && (
        <Alert severity="success" role="status">
          Institution created as one institution with one school profile (version {created.taxonomy.version_no} of its
          classification). No features were turned on.
        </Alert>
      )}
    </Box>
  );
}
