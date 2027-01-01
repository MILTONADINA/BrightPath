import { useRef, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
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
  summary?: ReactNode;
  title: string;
  submitLabel: string;
  fields: readonly Field[];
  onClose: () => void;
  /** `intentId` stays the same for one content: retries and undone edits. */
  onSubmit: (values: FieldValues, intentId: string) => Promise<unknown>;
  invalidate: readonly unknown[];
  /** A screen's own map: one intent per content, also after a closed form. */
  intents?: Map<string, string>;
}

export function FieldsDialog({
  title,
  submitLabel,
  fields,
  onClose,
  onSubmit,
  invalidate,
  summary,
  intents: screenIntents,
}: Props) {
  const sending = useRef(false);
  const client = useQueryClient();
  const ownIntents = useRef(new Map<string, string>());
  const [values, setValues] = useState<FieldValues>({});
  const save = useMutation({
    retry: false,
    onError: () => {
      sending.current = false;
    },
    mutationFn: () => {
      const intents = screenIntents ?? ownIntents.current;
      const body = Object.fromEntries(
        fields.map(({ name, type }) => [
          name,
          values[name]?.trim() || (type === 'check' ? 'false' : ''),
        ])
      );
      const content = JSON.stringify([invalidate, body]);
      const kept = intents.get(content) ?? crypto.randomUUID();
      intents.set(content, kept);
      return onSubmit(body, kept);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: invalidate });
      onClose();
    },
  });
  const set = (name: string, value: string) => setValues((old) => ({ ...old, [name]: value }));
  const complete = fields.every(
    (f) => f.optional || f.type === 'check' || (values[f.name] ?? '').trim() !== ''
  );
  return (
    <Dialog
      open
      onClose={() => {
        if (!sending.current) onClose();
      }}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {summary}
          {fields.map((field) =>
            field.type === 'check' ? (
              <FormControlLabel
                key={field.name}
                label={field.label}
                control={
                  <Checkbox
                    checked={values[field.name] === 'true'}
                    onChange={(e) => set(field.name, String(e.target.checked))}
                  />
                }
              />
            ) : (
              <TextField
                key={field.name}
                label={field.label}
                required={!field.optional}
                helperText={field.helper}
                multiline={field.multiline}
                select={field.type === 'select'}
                type={
                  field.type === 'datetime'
                    ? 'datetime-local'
                    : field.type === 'number'
                      ? 'number'
                      : 'text'
                }
                slotProps={field.type === 'datetime' ? { inputLabel: { shrink: true } } : undefined}
                value={values[field.name] ?? ''}
                onChange={(e) => set(field.name, e.target.value)}
              >
                {field.options?.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </TextField>
            )
          )}
          {save.isError && <RefusalNotice error={save.error} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={save.isPending} onClick={onClose} sx={{ minHeight: 48 }}>
          Cancel
        </Button>
        <Button
          sx={{ minHeight: 48 }}
          variant="contained"
          disabled={!complete || save.isPending}
          onClick={() => {
            if (sending.current) return;
            sending.current = true;
            save.mutate();
          }}
        >
          {submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
