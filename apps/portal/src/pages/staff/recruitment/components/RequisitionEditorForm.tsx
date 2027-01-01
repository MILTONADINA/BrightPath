/**
 * US-32.1 requisition editor. Compensation is entered and sent as exact decimal
 * strings with an ISO 4217 currency code; the browser never converts money to
 * a JSON number. The backend re-validates every field and min <= max.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import type { RequisitionContent, RequisitionListItem } from '@/lib/api/recruitment';
import { StaffPicker } from './StaffPicker';
import { contentFrom, validate, valuesFrom, type RequisitionFormValues } from './requisition-form';

interface Props {
  organizationId: string;
  initial: RequisitionListItem | null;
  submitLabel: string;
  busy: boolean;
  onSubmit: (content: RequisitionContent) => void;
  onCancel: () => void;
}

export function RequisitionEditorForm({ organizationId, initial, submitLabel, busy, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<RequisitionFormValues>(() => valuesFrom(initial));
  const [touched, setTouched] = useState(false);
  const errors = validate(values);
  const invalid = Object.keys(errors).length > 0;
  const field = (key: keyof RequisitionFormValues, label: string, extra: Record<string, unknown> = {}) => (
    <TextField
      label={label}
      value={values[key] as string}
      onChange={(event) => setValues((prev) => ({ ...prev, [key]: event.target.value }))}
      error={touched && Boolean(errors[key])}
      helperText={touched ? errors[key] : undefined}
      fullWidth
      {...extra}
    />
  );

  return (
    <Box
      component="form"
      aria-label="Requisition editor"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (!invalid) onSubmit(contentFrom(values));
      }}
      sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}
    >
      <Box sx={{ gridColumn: '1 / -1' }}>{field('purpose', 'Job purpose', { multiline: true, minRows: 2 })}</Box>
      <Box sx={{ gridColumn: '1 / -1' }}>
        {field('essential_criteria', 'Essential criteria (one per line)', { multiline: true, minRows: 3 })}
      </Box>
      {field('location', 'Location')}
      {field('terms_ref', 'Employment terms reference')}
      {field('compensation_min', 'Compensation minimum', { inputProps: { inputMode: 'decimal' } })}
      {field('compensation_max', 'Compensation maximum', { inputProps: { inputMode: 'decimal' } })}
      {field('currency', 'Currency (ISO 4217)', { inputProps: { maxLength: 3 } })}
      {field('outreach_channels', 'Approved outreach channels (comma separated)')}
      <StaffPicker
        organizationId={organizationId}
        label="Reviewers"
        value={values.reviewer_ids}
        onChange={(ids) => setValues((prev) => ({ ...prev, reviewer_ids: ids }))}
      />
      <StaffPicker
        organizationId={organizationId}
        label="Declared conflicts of interest"
        value={values.conflict_declarations}
        onChange={(ids) => setValues((prev) => ({ ...prev, conflict_declarations: ids }))}
      />
      <Box sx={{ gridColumn: '1 / -1', display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        <Button onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={busy}>{submitLabel}</Button>
      </Box>
    </Box>
  );
}
