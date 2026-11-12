import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { formatInstantWithZone, isoToWallTime } from '@/lib/api/saas-lifecycle';
import { REASON_MAX, type CancelFormValues } from './cancel-form.helper';


interface CancelEffectiveTimeStepProps {
  values: CancelFormValues;
  onChange: (values: CancelFormValues) => void;
  timeZone: string;
  termEndsAt: string | null;
  errors: { wallTime?: string; reason?: string };
}

/** Step 1 of 2: choose the explicit effective time and give a reason. */
export function CancelEffectiveTimeStep({ values, onChange, timeZone, termEndsAt, errors }: CancelEffectiveTimeStepProps) {
  const zoneLabel = formatInstantWithZone(new Date().toISOString(), timeZone)?.replace(/^.*\(/, '(') ?? `(${timeZone})`;

  return (
    <Stack spacing={2.5} sx={{ pt: 1 }}>
      <Typography variant="body2">
        Choose when service stops. Service continues until that time. Cancelling stops only future service; your school
        and its data are kept.
      </Typography>
      <TextField
        id="saas-cancel-effective-at"
        type="datetime-local"
        label={`Effective date and time ${zoneLabel}`}
        value={values.wallTime}
        onChange={(e) => onChange({ ...values, wallTime: e.target.value })}
        required
        error={Boolean(errors.wallTime)}
        helperText={errors.wallTime ?? `Times are in the school timezone ${zoneLabel}.`}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
        fullWidth
      />
      {termEndsAt && (
        <Button
          variant="text"
          onClick={() => onChange({ ...values, wallTime: isoToWallTime(termEndsAt, timeZone) })}
          sx={{ alignSelf: 'flex-start', minHeight: 48 }}
        >
          Use the end of the current term
        </Button>
      )}
      <TextField
        id="saas-cancel-reason"
        label="Reason for cancelling"
        value={values.reason}
        onChange={(e) => onChange({ ...values, reason: e.target.value.slice(0, REASON_MAX) })}
        required
        multiline
        minRows={3}
        error={Boolean(errors.reason)}
        helperText={errors.reason ?? `${values.reason.length}/${REASON_MAX} characters`}
        fullWidth
      />
    </Stack>
  );
}
