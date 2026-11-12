/**
 * Generate one export from a fixed as-of snapshot (FR-020). The recipient
 * warning must be acknowledged: once a file is downloaded it cannot be
 * recalled, and revoking later only stops new downloads.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Typography from '@mui/material/Typography';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import type { GenerateExportInput } from '@/lib/api/financial/finance-adjustments/types';
import { LoadingState } from './AdjustmentsStatus';
import { TextInput } from './FormFields';
import { isIsoInstant } from './money-format-helper';

type Errors = Partial<Record<'as_of' | 'purpose' | 'ack', string>>;

export function ExportGenerateForm(props: {
  generating: boolean;
  online: boolean;
  retryLabel: boolean;
  onGenerate: (input: GenerateExportInput) => void;
}) {
  const [asOf, setAsOf] = useState('');
  const [purpose, setPurpose] = useState('');
  const [ack, setAck] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    if (!isIsoInstant(asOf.trim())) next.as_of = 'Enter an ISO 8601 time with its offset, for example 2026-11-30T23:59:59Z.';
    if (purpose.trim().length < 3 || purpose.trim().length > 200) next.purpose = 'Enter a purpose of 3 to 200 characters.';
    if (!ack) next.ack = 'Confirm that you understand the warning.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    props.onGenerate({
      kind: 'settlements',
      as_of: asOf.trim(),
      purpose: purpose.trim(),
      irreversible_disclosure_acknowledged: true,
    });
  };

  return (
    <Box component="form" noValidate onSubmit={submit} aria-label="Generate export">
      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        Generate a settlement export
      </Typography>
      <TextInput
        id="export-as-of"
        label="As of"
        value={asOf}
        onChange={(v) => {
          setAsOf(v);
          setErrors((e) => ({ ...e, as_of: undefined }));
        }}
        error={errors.as_of}
        required
        placeholder="YYYY-MM-DDTHH:MM:SSZ"
        help="The export is a fixed snapshot of every settlement up to this time."
        disabled={props.generating}
      />
      <TextInput
        id="export-purpose"
        label="Purpose"
        value={purpose}
        onChange={(v) => {
          setPurpose(v);
          setErrors((e) => ({ ...e, purpose: undefined }));
        }}
        error={errors.purpose}
        required
        maxLength={200}
        help="Why this export is needed and who will receive it."
        disabled={props.generating}
      />
      <Alert severity="warning" icon={<WarningAmberIcon />} sx={{ my: 2 }}>
        <AlertTitle>Before you share this file</AlertTitle>
        The file contains payer and learner references. Share it only with a recipient who is allowed to see them.
        Once the file is downloaded it cannot be recalled. Revoking the export later stops new downloads only.
      </Alert>
      <FormControlLabel
        control={
          <Checkbox
            checked={ack}
            onChange={(event) => {
              setAck(event.target.checked);
              setErrors((e) => ({ ...e, ack: undefined }));
            }}
            disabled={props.generating}
            inputProps={{ 'aria-describedby': errors.ack ? 'export-ack-error' : undefined }}
          />
        }
        label="I understand that a downloaded file cannot be recalled."
      />
      {errors.ack ? (
        <FormHelperText id="export-ack-error" error>
          {errors.ack}
        </FormHelperText>
      ) : null}
      {props.generating ? <LoadingState label="Generating the export." /> : null}
      <Box>
        <Button type="submit" variant="contained" sx={{ mt: 2 }} disabled={props.generating || !props.online}>
          {props.retryLabel ? 'Try again with the same details' : 'Generate export'}
        </Button>
      </Box>
    </Box>
  );
}
