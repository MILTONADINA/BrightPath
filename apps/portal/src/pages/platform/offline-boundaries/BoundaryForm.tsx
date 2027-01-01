/** The fields of a boundary row, or of the end of one, and the send button. */
import { FormEvent, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { classifyCustodyError, codeIs } from '@/components/boarding/custody/custody-request';

export interface BoundaryField {
  name: string;
  label: string;
  max?: number;
  type?: string;
  optional?: boolean;
  options?: readonly string[];
}

interface Props {
  label: string;
  fields: readonly BoundaryField[];
  submit: (values: Record<string, string>) => Promise<void>;
  onSettled: () => void;
}

function message(error: unknown): string {
  const { kind, code } = classifyCustodyError(error);
  // The row version is unique, so a repeat after a lost answer is a conflict.
  if (codeIs(code, 'OFFLINE.BOUNDARY.CONFLICT')) return 'That version already exists or has already ended. The list was read again.';
  if (kind === 'not_confirmed') return 'Not confirmed. Check the list before you send it again.';
  if (codeIs(code, 'MFA_REQUIRED')) return 'A second factor is required. Complete it, then send again.';
  return 'Refused. Nothing was changed.';
}

export function BoundaryForm({ label, fields, submit, onSettled }: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFailure(null);
    try {
      await submit(values);
      setValues({});
    } catch (error) {
      setFailure(message(error));
    } finally {
      setBusy(false);
      onSettled();
    }
  };

  return (
    <Stack component="form" spacing={1.5} aria-label={label} onSubmit={(event) => { void send(event); /* void: send reports its own failure */ }}>
      {fields.map((field) => (
        <TextField
          key={field.name}
          label={field.label}
          type={field.type ?? 'text'}
          select={!!field.options}
          required={!field.optional}
          value={values[field.name] ?? ''}
          onChange={(event) => setValues((held) => ({ ...held, [field.name]: event.target.value }))}
          slotProps={{
            htmlInput: field.max ? { maxLength: field.max } : {},
            inputLabel: field.type ? { shrink: true } : {},
          }}
        >
          {field.options?.map((option) => (
            <MenuItem key={option} value={option}>
              {option}
            </MenuItem>
          ))}
        </TextField>
      ))}
      {failure && <Alert severity="error" role="alert">{failure}</Alert>}
      <Button type="submit" variant="contained" disabled={busy} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
        {label}
      </Button>
    </Stack>
  );
}
