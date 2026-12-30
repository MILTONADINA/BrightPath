/** One text field bound to a string-record form, shared by the request forms. */
import TextField from '@mui/material/TextField';

export type Form = Record<string, string>;

export function formField(
  form: Form,
  setForm: (next: Form) => void,
  key: string,
  label: string,
  options: { type?: string; optional?: boolean; multiline?: boolean } = {},
) {
  return (
    <TextField
      key={key}
      label={label}
      type={options.type}
      required={!options.optional}
      multiline={options.multiline}
      minRows={options.multiline ? 4 : undefined}
      value={form[key] ?? ''}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      slotProps={options.type === 'datetime-local' ? { inputLabel: { shrink: true } } : undefined}
    />
  );
}

export const instant = (value: string | undefined) =>
  value ? new Date(value).toISOString() : undefined;
