/**
 * FullNameField: the shared name input (FR-006, BP-LOCALE-NAMES-001).
 *
 * One "full name" field plus an optional "how should we call you" field.
 * There is no first/last split and nothing is required beyond a non-empty
 * full name. The value is passed on exactly as typed: no trimming, case
 * change, Unicode normalization or ASCII folding. `dir="auto"` lets Arabic
 * and other right-to-left names render in their own direction.
 * The server check (POST /settings/locale/validate-name) is authoritative.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyApiFailure, failureMessage } from './api-errors';
import { COPY } from './copy';
import { useValidateName } from './hooks';

export interface FullNameValue {
  fullName: string;
  preferredName: string;
}

export interface FullNameFieldProps {
  value: FullNameValue;
  onChange: (value: FullNameValue) => void;
  /** Called with the server verdict for the current full name. */
  onValidated?: (valid: boolean) => void;
  required?: boolean;
  idPrefix?: string;
  maxLength?: number;
}

export function FullNameField({
  value, onChange, onValidated, required = true, idPrefix = 'full-name', maxLength,
}: FullNameFieldProps) {
  const isOnline = useOnlineStatus();
  const check = useValidateName();
  const [checkedValue, setCheckedValue] = useState<string | null>(null);
  const isEmpty = value.fullName.trim().length === 0;

  const runCheck = () => {
    if (isEmpty || !isOnline || checkedValue === value.fullName) return;
    const sent = value.fullName;
    setCheckedValue(sent);
    check.mutate(sent, { onSuccess: (r) => onValidated?.(r.valid) });
  };

  let error: string | null = null;
  if (required && isEmpty && checkedValue !== null) error = COPY.nameEmpty;
  else if (checkedValue === value.fullName && check.data && !check.data.valid) error = COPY.nameRejected;
  else if (checkedValue === value.fullName && check.error) error = failureMessage(classifyApiFailure(check.error));
  else if (!isOnline && checkedValue !== null) error = COPY.offline;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField
        id={`${idPrefix}-full`}
        label={COPY.nameLabel}
        value={value.fullName}
        required={required}
        onChange={(e) => onChange({ ...value, fullName: e.target.value })}
        onBlur={() => { if (isEmpty) setCheckedValue(''); else runCheck(); }}
        error={Boolean(error)}
        helperText={error ?? (check.isPending ? COPY.checking : COPY.nameHelp)}
        autoComplete="name"
        slotProps={{
          htmlInput: { dir: 'auto', spellCheck: false, autoCapitalize: 'off', maxLength, 'data-testid': `${idPrefix}-full` },
          formHelperText: { role: error ? 'alert' : undefined },
        }}
        fullWidth
      />
      <TextField
        id={`${idPrefix}-preferred`}
        label={COPY.preferredNameLabel}
        value={value.preferredName}
        onChange={(e) => onChange({ ...value, preferredName: e.target.value })}
        autoComplete="nickname"
        slotProps={{
          htmlInput: { dir: 'auto', spellCheck: false, autoCapitalize: 'off', maxLength, 'data-testid': `${idPrefix}-preferred` },
        }}
        fullWidth
      />
    </Box>
  );
}
