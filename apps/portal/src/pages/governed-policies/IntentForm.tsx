import { useState, type FormEvent } from 'react';
import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import { useAdmissionsIntent } from '@/pages/admissions/components/useAdmissionsIntent';

export interface FormField {
  name: string;
  label: string;
  type?: 'text' | 'lines' | 'number' | 'datetime' | 'select' | 'multiselect';
  options?: { value: string; label: string }[];
  optional?: boolean;
  maxLength?: number;
  helperText?: string;
}

export type FormValues = Record<string, string>;

/** Multiselect values are comma joined; lines are newline separated. */
export const listValue = (value: string | undefined, separator: ',' | '\n' = ',') =>
  (value ?? '').split(separator).map((part) => part.trim()).filter(Boolean);

export const instantValue = (value: string) => new Date(value).toISOString();

/**
 * One effectful action. The intent id stays the same across a retry of an
 * unconfirmed save, so a lost answer never creates a second record.
 */
export function IntentForm({
  fields = [],
  submitLabel,
  send,
  onDone,
  disabled,
}: {
  fields?: FormField[];
  submitLabel: string;
  send: (intentId: string, values: FormValues) => Promise<unknown>;
  onDone: () => void;
  disabled?: boolean;
}) {
  const [values, setValues] = useState<FormValues>({});
  const intent = useAdmissionsIntent<FormValues, true>(async (id, body) => {
    await send(id, body);
    return true;
  });
  const missing = fields.some((f) => !f.optional && !(values[f.name] ?? '').trim());
  const done = (saved: true | null) => {
    if (saved) {
      setValues({});
      onDone();
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void intent.submit(values).then(done);
  };
  return (
    <Stack component="form" spacing={1.5} onSubmit={submit}>
      {fields.map((f) => (
        <TextField
          key={f.name}
          label={f.label}
          required={!f.optional}
          helperText={f.helperText}
          select={f.type === 'select' || f.type === 'multiselect'}
          multiline={f.type === 'lines'}
          minRows={f.type === 'lines' ? 2 : undefined}
          type={f.type === 'number' ? 'number' : f.type === 'datetime' ? 'datetime-local' : 'text'}
          slotProps={{
            htmlInput: { maxLength: f.maxLength, min: f.type === 'number' ? 0 : undefined },
            inputLabel: f.type === 'datetime' ? { shrink: true } : undefined,
            select: f.type === 'multiselect' ? { multiple: true } : undefined,
          }}
          value={f.type === 'multiselect' ? listValue(values[f.name]) : (values[f.name] ?? '')}
          onChange={(e) => {
            const next: unknown = e.target.value;
            setValues((v) => ({ ...v, [f.name]: Array.isArray(next) ? next.join(',') : String(next) }));
          }}
        >
          {f.options?.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
        </TextField>
      ))}
      {intent.error && (
        <Alert severity="error" role="alert">
          {intent.error.message}
          {intent.error.code ? ` (${intent.error.code})` : ''}
        </Alert>
      )}
      {intent.status === 'succeeded' && <Alert severity="success">Saved.</Alert>}
      <Stack direction="row" spacing={1}>
        {intent.status === 'unconfirmed' ? (
          <>
            <Button sx={{ minHeight: 48 }} variant="contained" onClick={() => void intent.retry().then(done)}>
              Retry
            </Button>
            <Button sx={{ minHeight: 48 }} onClick={intent.discard}>Discard</Button>
          </>
        ) : (
          <Button
            type="submit"
            variant="contained"
            sx={{ minHeight: 48 }}
            disabled={disabled || missing || intent.busy}
          >
            {submitLabel}
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
