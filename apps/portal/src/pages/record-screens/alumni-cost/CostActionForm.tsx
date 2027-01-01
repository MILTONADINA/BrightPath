/** One cost-owner act: its fields, the shared evidence and the send button. */
import { FormEvent, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { classifyCustodyError } from '@/components/boarding/custody/custody-request';
import type { Evidence } from '@/lib/api/alumni-cost-approvals';
import { costMessage } from './cost-approval-model';

export interface CostField {
  name: string;
  label: string;
  options?: readonly string[];
  type?: string;
  optional?: boolean;
  pattern?: string;
  helper?: string;
}

const EVIDENCE: CostField[] = [
  { name: 'reason', label: 'Reason' },
  { name: 'evidenceRef', label: 'Evidence reference' },
  { name: 'provenance', label: 'Source of the evidence' },
];

interface Props {
  label: string;
  fields?: readonly CostField[];
  submit: (values: Record<string, string>, evidence: Evidence) => Promise<void>;
  onSettled: () => void;
  /** Wording of a refusal, for another screen that reuses this form. */
  describe?: (error: unknown, fallback: string) => string;
}

export function CostActionForm({ label, fields = [], submit, onSettled, describe = costMessage }: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // The same intent is sent again only while the answer to it is unknown.
  const intent = useRef<string | null>(null);
  const all = [...fields, ...EVIDENCE];

  const change = (name: string, value: string) => {
    intent.current = null;
    setDone(false);
    setValues((held) => ({ ...held, [name]: value }));
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    intent.current ??= crypto.randomUUID();
    setBusy(true);
    setFailure(null);
    try {
      await submit(values, {
        intentId: intent.current,
        reason: values.reason ?? '',
        evidenceRef: values.evidenceRef ?? '',
        provenance: values.provenance ?? '',
      });
      intent.current = null;
      setValues({});
      setDone(true);
      onSettled();
    } catch (error) {
      const { kind } = classifyCustodyError(error);
      if (kind !== 'not_confirmed') {
        intent.current = null;
        onSettled();
      }
      setFailure(
        kind === 'not_confirmed'
          ? 'Not confirmed. Send the same entry again.'
          : describe(error, 'Refused. Nothing was changed.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack component="form" spacing={1.5} onSubmit={(event) => { void send(event); /* void: send reports its own failure */ }} aria-label={label}>
      {all.map((field) => (
        <TextField
          key={field.name}
          label={field.label}
          type={field.type ?? 'text'}
          select={!!field.options}
          required={!field.optional}
          helperText={field.helper}
          value={values[field.name] ?? ''}
          onChange={(event) => change(field.name, event.target.value)}
          slotProps={{
            htmlInput: field.pattern ? { pattern: field.pattern } : {},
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
      {done && <Alert severity="success">Recorded.</Alert>}
      <Button type="submit" variant="contained" disabled={busy} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
        {label}
      </Button>
    </Stack>
  );
}
