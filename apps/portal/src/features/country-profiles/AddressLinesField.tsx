/**
 * AddressLinesField: free-text address lines (FR-004).
 *
 * Addresses are free-text lines in any order and script, plus optional
 * structured parts when the selected profile offers them. No part is
 * required, no postcode or street pattern is imposed, and lines are kept
 * exactly as typed. The server check (validate-contact, kind "address") is
 * authoritative; the lines are sent joined by a newline.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyApiFailure, failureMessage } from './api-errors';
import { COPY } from './copy';
import { useValidateContact } from './hooks';
import type { AddressRuleSet, ValidateContactResult } from './types';

export interface AddressValue {
  lines: string[];
  parts: Record<string, string>;
}

export interface AddressLinesFieldProps {
  value: AddressValue;
  onChange: (value: AddressValue) => void;
  rules?: AddressRuleSet | null;
  countryHint?: string | null;
  onValidated?: (result: ValidateContactResult) => void;
  idPrefix?: string;
}

const DEFAULT_MAX_LINES = 6;

export function joinAddressLines(lines: string[]): string {
  return lines.filter((l) => l.trim().length > 0).join('\n');
}

export function AddressLinesField({
  value, onChange, rules, countryHint, onValidated, idPrefix = 'address',
}: AddressLinesFieldProps) {
  const isOnline = useOnlineStatus();
  const check = useValidateContact();
  const [checkedValue, setCheckedValue] = useState<string | null>(null);
  const maxLines = Math.max(1, rules?.max_lines ?? DEFAULT_MAX_LINES);
  const lines = value.lines.length > 0 ? value.lines : [''];
  const joined = joinAddressLines(lines);

  const setLine = (index: number, text: string) => {
    const next = [...lines];
    next[index] = text;
    onChange({ ...value, lines: next });
  };

  const runCheck = () => {
    if (joined.length === 0 || checkedValue === joined) return;
    setCheckedValue(joined);
    if (!isOnline) return;
    check.mutate(
      { kind: 'address', value: joined, country_hint: countryHint ?? null },
      { onSuccess: (r) => onValidated?.(r) },
    );
  };

  const current = checkedValue !== null && checkedValue === joined;
  let error: string | null = null;
  if (current && !isOnline) error = COPY.offline;
  else if (current && check.data && !check.data.valid) error = COPY.addressRejected;
  else if (current && check.error) error = failureMessage(classifyApiFailure(check.error));

  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography component="legend" variant="subtitle2" sx={{ mb: 0.5 }}>{COPY.addressLabel}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {rules?.description || COPY.addressHelp}
      </Typography>
      {lines.map((line, i) => (
        <TextField
          key={`${idPrefix}-line-${i}`}
          id={`${idPrefix}-line-${i}`}
          label={COPY.addressLine(i + 1)}
          value={line}
          onChange={(e) => setLine(i, e.target.value)}
          onBlur={runCheck}
          slotProps={{ htmlInput: { dir: 'auto', spellCheck: false, 'data-testid': `${idPrefix}-line-${i}` } }}
          fullWidth
        />
      ))}
      {lines.length < maxLines && (
        <Button
          variant="text"
          onClick={() => onChange({ ...value, lines: [...lines, ''] })}
          sx={{ alignSelf: 'flex-start', minHeight: 48 }}
        >
          {COPY.addressAddLine}
        </Button>
      )}
      {(rules?.structured_parts ?? []).map((part) => (
        <TextField
          key={part.key}
          id={`${idPrefix}-part-${part.key}`}
          label={COPY.optionalPart(part.label)}
          value={value.parts[part.key] ?? ''}
          onChange={(e) => onChange({ ...value, parts: { ...value.parts, [part.key]: e.target.value } })}
          slotProps={{ htmlInput: { dir: 'auto', spellCheck: false } }}
          fullWidth
        />
      ))}
      {error && <Alert severity="error" role="alert">{error}</Alert>}
      {current && check.data?.valid && <Alert severity="success" role="status">{COPY.looksValid}</Alert>}
    </Box>
  );
}
