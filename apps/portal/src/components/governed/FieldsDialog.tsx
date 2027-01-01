import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, MenuItem, Stack, TextField,
} from '@mui/material';
import { RefusalNotice } from './refusal';

export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'datetime' | 'select' | 'check';
  /** Choices for `select`; ids come from server answers only. */
  options?: ReadonlyArray<{ value: string; label: string }>;
  optional?: boolean;
  helper?: string;
  multiline?: boolean;
}

export type FieldValues = Record<string, string>;

interface Props {
  title: string;
  submitLabel: string;
  fields: readonly Field[];
  onClose: () => void;
  /** `intentId` stays the same for retries of one open dialog. */
  onSubmit: (values: FieldValues, intentId: string) => Promise<unknown>;
  invalidate: readonly unknown[];
  /** Give the screen's own map to keep an intent when the form is closed. */
  intents?: Map<string, string>;
}

export function FieldsDialog({ title, submitLabel, fields, onClose, onSubmit, invalidate, intents: kept }: Props) {
  const client = useQueryClient();
  const own = useRef(new Map<string, string>());
  const intents = kept ?? own.current;
  const sending = useRef(false);
  const [values, setValues] = useState<FieldValues>({});
  const save = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(fields.map(({ name, type }) => [name,
        values[name]?.trim() || (type === 'check' ? 'false' : '')]));
      const content = JSON.stringify([invalidate, body]);
      const intent = intents.get(content) ?? crypto.randomUUID();
      intents.set(content, intent);
      return onSubmit(body, intent);
    },
    onSettled: () => { sending.current = false; },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: invalidate });
      onClose();
    },
  });
  const set = (name: string, value: string) => setValues((old) => ({ ...old, [name]: value }));
  const complete = fields.every((f) => f.optional || f.type === 'check' || (values[f.name] ?? '').trim() !== '');
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {fields.map((field) =>
            field.type === 'check' ? (
              <FormControlLabel
                key={field.name}
                label={field.label}
                control={<Checkbox checked={values[field.name] === 'true'} onChange={(e) => set(field.name, String(e.target.checked))} />}
              />
            ) : (
              <TextField
                key={field.name}
                label={field.label}
                required={!field.optional}
                helperText={field.helper}
                multiline={field.multiline}
                select={field.type === 'select'}
                type={field.type === 'datetime' ? 'datetime-local' : field.type === 'number' ? 'number' : 'text'}
                slotProps={field.type === 'datetime' ? { inputLabel: { shrink: true } } : undefined}
                value={values[field.name] ?? ''}
                onChange={(e) => set(field.name, e.target.value)}
              >
                {field.options?.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
              </TextField>
            ),
          )}
          {save.isError && <RefusalNotice error={save.error} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!complete || save.isPending} onClick={() => { if (!sending.current) { sending.current = true; save.mutate(); } }}>
          {submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
