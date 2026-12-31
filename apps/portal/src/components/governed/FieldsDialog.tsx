import { useRef, useState } from 'react';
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
  title: string;
  submitLabel: string;
  fields: readonly Field[];
  onClose: () => void;
  /** `intentId` stays the same for retries of one open dialog. */
  onSubmit: (values: FieldValues, intentId: string) => Promise<unknown>;
  invalidate: readonly unknown[];
}

export function FieldsDialog({ title, submitLabel, fields, onClose, onSubmit, invalidate }: Props) {
  const client = useQueryClient();
  const [intentId] = useState(() => crypto.randomUUID());
  const [values, setValues] = useState<FieldValues>({});
  // Set at once: the button is only disabled after the next render.
  const sending = useRef(false);
  const save = useMutation({
    mutationFn: () => onSubmit(values, intentId),
    onSettled: () => {
      sending.current = false;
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
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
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
        <Button onClick={onClose} sx={{ minHeight: 48 }}>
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
