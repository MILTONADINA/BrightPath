/**
 * Provisioning request fields (feature 14, FR-013 / US-14.4). There is no role,
 * owner principal or subject field: the server sends one pending invitation to
 * the owner's work email and binds the owner only when it is accepted
 * (OWNER-INVITE-001). Only the standalone organization shape is decided
 * (LB-06-F07), so it is the only one offered. The address is held in memory
 * only for a retry; it is never stored.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { COPY } from './tenant-lifecycle-copy';

export interface ProvisioningFormValues {
  ownerContactEmail: string;
  countryCode: string;
  institutionType: string;
  institutionName: string;
  legalAck: boolean;
}

const COUNTRY = /^[A-Z]{2}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/;
const INSTITUTION_TYPE = /^[a-z][a-z0-9_]{1,49}$/;

/** UX pre-check mirroring the DTO; the backend stays authoritative. */
function provisioningFormComplete(values: ProvisioningFormValues): boolean {
  return (
    EMAIL.test(values.ownerContactEmail.trim()) &&
    values.ownerContactEmail.trim().length <= 254 &&
    COUNTRY.test(values.countryCode) &&
    INSTITUTION_TYPE.test(values.institutionType) &&
    values.institutionName.trim().length >= 2 &&
    values.institutionName.trim().length <= 255 &&
    values.legalAck
  );
}

export interface ProvisioningRequestFormProps {
  values: ProvisioningFormValues;
  disabled: boolean;
  onChange: (values: ProvisioningFormValues) => void;
  onSubmit: () => void;
}

export function ProvisioningRequestForm({ values, disabled, onChange, onSubmit }: ProvisioningRequestFormProps) {
  const T = COPY.provisioning;
  const complete = provisioningFormComplete(values);
  const countryBad = values.countryCode !== '' && !COUNTRY.test(values.countryCode);
  const typeBad = values.institutionType !== '' && !INSTITUTION_TYPE.test(values.institutionType);
  const emailBad = values.ownerContactEmail.trim() !== '' && !EMAIL.test(values.ownerContactEmail.trim());

  return (
    <Box
      component="form"
      noValidate
      aria-label={T.formLabel}
      onSubmit={(event) => {
        event.preventDefault();
        if (complete && !disabled) onSubmit();
      }}
      sx={{ display: 'grid', gap: 2, maxWidth: 560 }}
    >
      <TextField
        id="provision-owner-email"
        type="email"
        label={T.ownerEmailLabel}
        helperText={T.ownerEmailHelp}
        error={emailBad}
        value={values.ownerContactEmail}
        onChange={(event) => onChange({ ...values, ownerContactEmail: event.target.value })}
        disabled={disabled}
        required
        autoComplete="off"
        slotProps={{ htmlInput: { maxLength: 254, spellCheck: false } }}
      />
      <TextField
        id="provision-country"
        label={T.countryLabel}
        helperText={T.countryHelp}
        error={countryBad}
        value={values.countryCode}
        onChange={(event) => onChange({ ...values, countryCode: event.target.value.toUpperCase().slice(0, 2) })}
        disabled={disabled}
        required
        slotProps={{ htmlInput: { maxLength: 2, autoCapitalize: 'characters' } }}
      />
      <TextField
        id="provision-institution-type"
        label={T.institutionTypeLabel}
        helperText={T.institutionTypeHelp}
        error={typeBad}
        value={values.institutionType}
        onChange={(event) => onChange({ ...values, institutionType: event.target.value })}
        disabled={disabled}
        required
        slotProps={{ htmlInput: { maxLength: 50 } }}
      />
      <TextField
        id="provision-institution-name"
        label={T.institutionNameLabel}
        value={values.institutionName}
        onChange={(event) => onChange({ ...values, institutionName: event.target.value })}
        disabled={disabled}
        required
        slotProps={{ htmlInput: { maxLength: 255 } }}
      />
      <Box>
        <Typography variant="body2" color="text.secondary">
          {T.topologyLabel}
        </Typography>
        <Typography variant="body1">{T.topologyStandalone}</Typography>
      </Box>
      <FormControlLabel
        control={
          <Checkbox
            checked={values.legalAck}
            onChange={(event) => onChange({ ...values, legalAck: event.target.checked })}
            disabled={disabled}
            sx={{ p: 1.5 }}
          />
        }
        label={T.legalAckLabel}
      />
      <Box>
        <Button type="submit" variant="contained" disabled={!complete || disabled} sx={{ minHeight: 48 }}>
          {T.send}
        </Button>
      </Box>
    </Box>
  );
}
