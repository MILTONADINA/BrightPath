/** Draft a new version; publishing it is another person's act. */
import { useState } from 'react';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Failure } from '@/pages/record-screens/RecordStates';
import { PickedField } from './PickedField';
import { call } from './recordsApi';
import type { RecordKind } from './recordsConfig';
import { useIntents } from './useIntents';

function content(kind: RecordKind, values: Record<string, string>) {
  const out: Record<string, string | number | boolean> = { action: 'set' };
  for (const field of kind.fields) {
    const value = (values[field.name] ?? '').trim();
    if (field.number) out[field.name] = Number(value);
    else if (field.name === 'quarantineHidesDescendants') out[field.name] = value === 'Hidden';
    else out[field.name] = value;
  }
  out.reason = (values.reason ?? '').trim();
  out.evidenceRef = (values.evidenceRef ?? '').trim();
  return out;
}

export function RecordDraftForm({ kind, online }: { kind: RecordKind; online: boolean }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const intents = useIntents();
  const queries = useQueryClient();
  const draft = useMutation({
    mutationFn: (body: Record<string, string | number | boolean>) => {
      const intentId = intents.idFor(body);
      return call(kind.draft, { data: { ...body, intentId }, intentId });
    },
    onSuccess: (_answer, body) => {
      intents.done(body);
      setValues({});
      void queries.invalidateQueries({ queryKey: ['lms-records'] });
    },
  });
  const set = (name: string, value: string, resets: readonly string[] = []) =>
    setValues((old) => ({
      ...old,
      ...Object.fromEntries(resets.map((other) => [other, ''])),
      [name]: value,
    }));
  const complete = [...kind.fields.map((f) => f.name), 'reason', 'evidenceRef'].every((name) =>
    (values[name] ?? '').trim(),
  );

  return (
    <Stack spacing={2} sx={{ maxWidth: 560 }}>
      <Typography variant="h6" component="h2">
        New draft
      </Typography>
      {kind.fields.map((field) =>
        field.choices && kind.choices ? (
          <PickedField
            key={field.name}
            field={field}
            operation={kind.choices}
            courseId={values.courseId}
            value={values[field.name] ?? ''}
            onChange={(value) => set(field.name, value, field.resets)}
          />
        ) : (
          <TextField
            key={field.name}
            label={field.label}
            select={Boolean(field.options)}
            type={field.number ? 'number' : 'text'}
            slotProps={field.number ? { htmlInput: { min: 1 } } : undefined}
            value={values[field.name] ?? ''}
            onChange={(event) => set(field.name, event.target.value)}
          >
            {field.options?.map((option) => (
              <MenuItem key={option} value={option}>
                {option}
              </MenuItem>
            ))}
          </TextField>
        ),
      )}
      <TextField
        label="Reason"
        multiline
        slotProps={{ htmlInput: { maxLength: 500 } }}
        value={values.reason ?? ''}
        onChange={(event) => set('reason', event.target.value)}
      />
      <TextField
        label="Evidence reference"
        helperText="The minutes, form or file that supports this"
        slotProps={{ htmlInput: { maxLength: 128 } }}
        value={values.evidenceRef ?? ''}
        onChange={(event) => set('evidenceRef', event.target.value)}
      />
      {draft.isError && <Failure error={draft.error} />}
      {draft.isSuccess && (
        <Typography role="status">Draft saved. Another person must publish it.</Typography>
      )}
      <Button
        variant="contained"
        disabled={!online || !complete || draft.isPending}
        onClick={() => draft.mutate(content(kind, values))}
      >
        Save draft
      </Button>
    </Stack>
  );
}
