/**
 * Versioned correction (FR-008, BP-APPLICATION-CORRECT-001). Bound to the
 * version the corrector read; a stale base shows the conflict view and never
 * overwrites. A reason is required. Dependents (offer, reservation) are
 * revalidated by the server, never silently changed.
 */
import { useCallback, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  correctAdmissionsApplication,
  type AdmissionsApplicationReadModel,
  type CorrectApplicationBody,
} from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES } from './admissions-messages';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

type Kind = CorrectApplicationBody['correction_kind'];

/** Stale-base conflict view: what the user read versus "reload for current". */
export function StaleBaseView({
  readVersion, message, onReload,
}: { readVersion: number; message: string; onReload: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      sx={{ mt: 2 }}
      data-testid="admissions-stale-base"
      action={<Button color="inherit" onClick={onReload} sx={admissionsTargetSx}>Reload current version</Button>}
    >
      <Typography component="p">{message}</Typography>
      <Typography component="p">You were working from version {readVersion}. Nothing was changed.</Typography>
    </Alert>
  );
}

export function CorrectionForm({
  app, organizationId, onSaved,
}: {
  app: AdmissionsApplicationReadModel;
  organizationId: string;
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<Kind | ''>('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const send = useCallback(
    (intentId: string, body: Omit<CorrectApplicationBody, 'intent_id' | 'organization_id'>) =>
      correctAdmissionsApplication(app.id, { ...body, intent_id: intentId, organization_id: organizationId }),
    [app.id, organizationId],
  );
  const intent = useAdmissionsIntent(send);
  const reasonMissing = reason.trim().length === 0;

  const submit = async () => {
    setTouched(true);
    if (!kind || reasonMissing) return;
    const saved = await intent.submit({ base_version: app.version, correction_kind: kind, reason: reason.trim() });
    if (saved) onSaved();
  };
  const stale = intent.error?.kind === 'stale';

  return (
    <Box component="section" aria-labelledby="admissions-correction-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-correction-heading" variant="h5" component="h2" gutterBottom>
        Correct this application
      </Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Correcting version {app.version}. The original record is kept; a new correction version is added.
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 560 }}>
        <FormControl required error={touched && !kind}>
          <FormLabel id="admissions-correction-kind">What is being corrected</FormLabel>
          <RadioGroup aria-labelledby="admissions-correction-kind" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            <FormControlLabel value="EVIDENCE_CHANGED" control={<Radio />} label="Evidence changed" />
            <FormControlLabel value="IDENTITY_MISTAKEN" control={<Radio />} label="Mistaken identity" />
          </RadioGroup>
        </FormControl>
        <TextField
          label="Reason"
          value={reason}
          required
          multiline
          minRows={2}
          slotProps={{ htmlInput: { maxLength: 500 } }}
          error={touched && reasonMissing}
          helperText={touched && reasonMissing ? ADMISSIONS_MESSAGES.reasonRequired : 'Required. At most 500 characters.'}
          onChange={(e) => setReason(e.target.value)}
        />
        <Box>
          <Button variant="contained" onClick={() => { void submit(); }} disabled={intent.busy || stale} sx={admissionsTargetSx}>
            {intent.busy ? 'Saving…' : 'Record correction'}
          </Button>
        </Box>
      </Stack>
      {stale && intent.error ? (
        <StaleBaseView
          readVersion={app.version}
          message={intent.error.message}
          onReload={() => { intent.discard(); onSaved(); }}
        />
      ) : (
        <MutationOutcome
          status={intent.status}
          error={intent.error}
          successText={intent.result ? `Correction ${intent.result.correction_version} recorded.` : 'Correction recorded.'}
          onRetry={() => void intent.retry().then((r) => r && onSaved())}
          onDiscard={intent.discard}
        />
      )}
    </Box>
  );
}
