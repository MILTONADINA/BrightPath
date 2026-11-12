/**
 * US-32.5 offer composer. Each issue creates a new immutable terms version;
 * earlier versions are kept. Compensation is an exact decimal string with an
 * ISO 4217 code; nothing is converted to a JSON number in the browser.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';

const DECIMAL = /^\d{1,12}(\.\d{1,4})?$/;
const CURRENCY = /^[A-Z]{3}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface OfferTermsDraft {
  compensation_min: string;
  compensation_max: string;
  currency: string;
  start_date: string;
  terms_ref: string;
}

interface Props {
  busy: boolean;
  onIssue: (terms: OfferTermsDraft) => void;
}

export function OfferComposer({ busy, onIssue }: Props) {
  const [terms, setTerms] = useState<OfferTermsDraft>({
    compensation_min: '', compensation_max: '', currency: '', start_date: '', terms_ref: '',
  });
  const [touched, setTouched] = useState(false);
  const errors: Partial<Record<keyof OfferTermsDraft, string>> = {};
  if (!DECIMAL.test(terms.compensation_min)) errors.compensation_min = 'Enter an amount such as 1200.00';
  if (!DECIMAL.test(terms.compensation_max)) errors.compensation_max = 'Enter an amount such as 1500.00';
  if (!CURRENCY.test(terms.currency)) errors.currency = 'Enter a three-letter ISO 4217 code';
  if (!DATE.test(terms.start_date)) errors.start_date = 'Choose a start date';
  if (!terms.terms_ref.trim()) errors.terms_ref = 'Enter the approved terms reference';
  const invalid = Object.keys(errors).length > 0;

  const field = (key: keyof OfferTermsDraft, label: string, extra: Record<string, unknown> = {}) => (
    <TextField
      label={label}
      value={terms[key]}
      onChange={(event) => setTerms((prev) => ({
        ...prev,
        [key]: key === 'currency' ? event.target.value.toUpperCase().slice(0, 3) : event.target.value,
      }))}
      error={touched && Boolean(errors[key])}
      helperText={touched ? errors[key] : undefined}
      {...extra}
    />
  );

  return (
    <Box
      component="form"
      aria-label="Offer composer"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (!invalid) onIssue({ ...terms, terms_ref: terms.terms_ref.trim() });
      }}
      sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}
    >
      {field('compensation_min', 'Compensation minimum', { inputProps: { inputMode: 'decimal' } })}
      {field('compensation_max', 'Compensation maximum', { inputProps: { inputMode: 'decimal' } })}
      {field('currency', 'Currency (ISO 4217)')}
      {field('start_date', 'Start date', { type: 'date', InputLabelProps: { shrink: true } })}
      {field('terms_ref', 'Approved terms reference')}
      <Box sx={{ alignSelf: 'center' }}>
        <Button type="submit" variant="contained" disabled={busy}>Issue offer version</Button>
      </Box>
    </Box>
  );
}
