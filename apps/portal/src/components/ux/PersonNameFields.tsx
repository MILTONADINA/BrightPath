/**
 * Feature 40 FR-011 / FR-016: name and address inputs for staff-facing person
 * forms. One name part is enough, labels are configurable, the required rule
 * is stated in text (never colour alone) and server field errors are shown on
 * the named field without touching what was typed.
 */
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { autoCompleteFor } from '@/lib/ux/ux-contracts';
import { UX_DEFAULT_NAME_LABELS, type UxPersonNameLabels } from './ux-person-name';

export interface PersonNameFieldsProps {
  given: string;
  family: string;
  onGivenChange: (value: string) => void;
  onFamilyChange: (value: string) => void;
  labels?: Partial<UxPersonNameLabels>;
  /** Field name -> message (e.g. from describeFormError). */
  errors?: Readonly<Record<string, string | undefined>>;
  /** Shown when neither name part is filled after a submit attempt. */
  missingNameText?: string | null;
  givenName?: string;
  familyName?: string;
  idPrefix?: string;
}

export function PersonNameFields({
  given,
  family,
  onGivenChange,
  onFamilyChange,
  labels,
  errors = {},
  missingNameText = null,
  givenName = 'first_name',
  familyName = 'last_name',
  idPrefix,
}: PersonNameFieldsProps) {
  const autoId = useId();
  const base = idPrefix ?? autoId;
  const l = { ...UX_DEFAULT_NAME_LABELS, ...labels };
  const hintId = `${base}-name-hint`;
  const givenError = errors[givenName] ?? missingNameText ?? undefined;
  const familyError = errors[familyName];
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }} aria-describedby={hintId}>
      <Typography component="p" variant="body2" id={hintId}>
        {l.hint}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
        <TextField
          id={`${base}-${givenName}`}
          name={givenName}
          label={l.given}
          value={given}
          onChange={(e) => onGivenChange(e.target.value)}
          autoComplete={autoCompleteFor('person_given_name')}
          error={Boolean(givenError)}
          helperText={givenError}
          fullWidth
          size="small"
        />
        <TextField
          id={`${base}-${familyName}`}
          name={familyName}
          label={`${l.family} (optional)`}
          value={family}
          onChange={(e) => onFamilyChange(e.target.value)}
          autoComplete={autoCompleteFor('person_family_name')}
          error={Boolean(familyError)}
          helperText={familyError}
          fullWidth
          size="small"
        />
      </Box>
    </Box>
  );
}

export interface AddressLinesFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  name?: string;
}

/** Free-form address lines: no postcode, street-number or region assumption. */
export function AddressLinesField({ value, onChange, label = 'Address (as you would write it)', error, name = 'address' }: AddressLinesFieldProps) {
  return (
    <TextField
      name={name}
      label={`${label} (optional)`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoCompleteFor('address_line')}
      multiline
      minRows={2}
      error={Boolean(error)}
      helperText={error ?? 'Use as many lines as you need, in any order.'}
      fullWidth
      size="small"
    />
  );
}

export default PersonNameFields;
