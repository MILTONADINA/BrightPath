import { useState } from 'react';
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
import { backendApi } from '@/lib/api/backendApi';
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

/** What one act sends; the dialog adds the intent id and sends it. */
export interface GovernedWrite {
  url: string;
  body: object;
}

interface Props {
  title: string;
  submitLabel: string;
  fields: readonly Field[];
  onClose: () => void;
  request: (values: FieldValues) => GovernedWrite;
  onSaved?: () => void;
  invalidate: readonly unknown[];
}

export function FieldsDialog(props: Props) {
  const { title, submitLabel, fields, onClose, request, onSaved, invalidate } = props;
  const client = useQueryClient();
  // One intent per open dialog: a retry after any failure repeats it.
  const [intentId] = useState(() => crypto.randomUUID());
  const [values, setValues] = useState<FieldValues>({});
  const save = useMutation({
    mutationFn: () => {
      const { url, body } = request(values);
      return backendApi.post(url, { ...body, intent_id: intentId });
    },
    onSuccess: async () => {
      onSaved?.();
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
          onClick={() => save.mutate()}
        >
          {submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
