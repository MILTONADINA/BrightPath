import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, MenuItem, Stack, TextField,
} from '@mui/material';
import { failureText } from './api';
import type { Field, FieldValues } from './families';

interface Props {
  title: string;
  fields: readonly Field[];
  onClose: () => void;
  /** `intentId` stays the same for retries of one open dialog. */
  onSubmit: (values: FieldValues, intentId: string) => Promise<unknown>;
}

export function PolicyDialog({ title, fields, onClose, onSubmit }: Props) {
  const [intentId] = useState(() => crypto.randomUUID());
  const [values, setValues] = useState<FieldValues>({});
  const save = useMutation({ mutationFn: () => onSubmit(values, intentId), onSuccess: onClose });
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
                type={field.type === 'date' || field.type === 'number' ? field.type : 'text'}
                slotProps={field.type === 'date' ? { inputLabel: { shrink: true } } : undefined}
                value={values[field.name] ?? ''}
                onChange={(e) => set(field.name, e.target.value)}
              >
                {field.options?.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
              </TextField>
            ),
          )}
          {save.isError && <Alert severity="error" role="alert">{failureText(save.error, 'Not saved. Try again.')}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} onClick={onClose}>Cancel</Button>
        <Button sx={{ minHeight: 48 }} variant="contained" disabled={!complete || save.isPending} onClick={() => save.mutate()}>
          {title}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
