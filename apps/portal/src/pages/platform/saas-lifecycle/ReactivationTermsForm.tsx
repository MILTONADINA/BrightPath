import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import type { ReactivationFormErrors, ReactivationFormValues } from './reactivation-form.helper';

interface ReactivationTermsFormProps {
  values: ReactivationFormValues;
  errors: ReactivationFormErrors;
  timeZone: string;
  onChange: (values: ReactivationFormValues) => void;
}

/** New approved terms for a reactivation (FR-014: a new term, never a rewrite). */
export function ReactivationTermsForm({ values, errors, timeZone, onChange }: ReactivationTermsFormProps) {
  const field = (name: keyof ReactivationFormValues, label: string, extra: Record<string, unknown> = {}) => (
    <TextField
      id={`saas-reactivation-${name}`}
      label={label}
      value={values[name]}
      onChange={(e) =>
        onChange({ ...values, [name]: name === 'currency' ? e.target.value.toUpperCase().slice(0, 3) : e.target.value })
      }
      error={Boolean(errors[name])}
      helperText={errors[name]}
      required
      fullWidth
      {...extra}
    />
  );
  const timeProps = { type: 'datetime-local', slotProps: { inputLabel: { shrink: true } } };
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      {field('new_terms_ref', 'Approved terms reference')}
      {field('starts_at', `New term starts (${timeZone})`, timeProps)}
      {field('ends_at', `New term ends (${timeZone})`, timeProps)}
      {field('plan_version_id', 'Plan version')}
      {field('price_version_id', 'Price version')}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        {field('currency', 'Currency (ISO 4217)')}
        {field('amount', 'Amount (exact)', { slotProps: { htmlInput: { inputMode: 'decimal' } } })}
      </Stack>
    </Stack>
  );
}
