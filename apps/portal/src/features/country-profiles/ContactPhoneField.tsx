/**
 * ContactPhoneField: the shared phone input (FR-004, BP-LOCALE-CONTACT-001).
 *
 * Accepts international or local format exactly as typed; the portal never
 * strips characters, prefixes a dial code or applies a national pattern. The
 * hint example comes from the selected profile's phone rule set, never from a
 * hard-coded country list. Acceptance is decided by the server
 * (POST /settings/locale/validate-contact); the stored identity is the
 * server's canonical value, and display formatting never changes it.
 * The help text states no channel reachability or safety fact.
 */
import { useState } from 'react';
import TextField from '@mui/material/TextField';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyApiFailure, failureMessage } from './api-errors';
import { COPY } from './copy';
import { useValidateContact } from './hooks';
import type { PhoneRuleSet, ValidateContactResult } from './types';

export interface ContactPhoneValue {
  /** What the user typed, kept verbatim. */
  raw: string;
  /** Server canonical form (E.164 or profile-defined); null until accepted. */
  canonical: string | null;
}

export interface ContactPhoneFieldProps {
  value: ContactPhoneValue;
  onChange: (value: ContactPhoneValue) => void;
  rules?: PhoneRuleSet | null;
  /** Optional ISO 3166-1 alpha-2 hint; never forces a country. */
  countryHint?: string | null;
  onValidated?: (result: ValidateContactResult) => void;
  required?: boolean;
  id?: string;
}

export function ContactPhoneField({
  value, onChange, rules, countryHint, onValidated, required = false, id = 'contact-phone',
}: ContactPhoneFieldProps) {
  const isOnline = useOnlineStatus();
  const check = useValidateContact();
  const [checkedValue, setCheckedValue] = useState<string | null>(null);
  const example = rules?.example?.trim() || null;
  const hint = example ? COPY.phoneHintWithExample(example) : COPY.phoneHintNoExample;

  const runCheck = () => {
    const sent = value.raw;
    if (sent.trim().length === 0 || checkedValue === sent) return;
    setCheckedValue(sent);
    if (!isOnline) return;
    check.mutate(
      { kind: 'phone', value: sent, country_hint: countryHint ?? null },
      {
        onSuccess: (result) => {
          onChange({ raw: sent, canonical: result.valid ? result.canonical ?? null : null });
          onValidated?.(result);
        },
      },
    );
  };

  const current = checkedValue !== null && checkedValue === value.raw;
  let error: string | null = null;
  let helper = hint;
  if (current && !isOnline) {
    error = COPY.offline;
  } else if (current && check.data && !check.data.valid) {
    error = example ? COPY.phoneRejectedWithExample(example) : COPY.phoneRejectedNoExample;
  } else if (current && check.error) {
    error = failureMessage(classifyApiFailure(check.error));
  } else if (current && check.data?.valid) {
    helper = check.data.canonical ? `${COPY.looksValid} ${COPY.phoneStoredAs(check.data.canonical)}` : COPY.looksValid;
  } else if (check.isPending) {
    helper = COPY.checking;
  }

  return (
    <TextField
      id={id}
      label={COPY.phoneLabel}
      type="tel"
      value={value.raw}
      required={required}
      onChange={(e) => onChange({ raw: e.target.value, canonical: null })}
      onBlur={runCheck}
      error={Boolean(error)}
      helperText={error ?? helper}
      autoComplete="tel"
      slotProps={{
        htmlInput: { inputMode: 'tel', dir: 'ltr', spellCheck: false, 'data-testid': id },
        formHelperText: { role: error ? 'alert' : undefined },
      }}
      fullWidth
    />
  );
}
