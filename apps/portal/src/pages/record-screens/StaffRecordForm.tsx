/** Draft a school record: new, a change of a listed record, or its end. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ChoiceField, Failure, useChoices } from './RecordStates';
import { callOperation } from './recordApi';
import { useRecordAction } from './useRecordAction';
import {
  STAFF_FAMILIES,
  staffDraftBody,
  staffFormValues,
  type SchoolRecordRow,
  type StaffField,
  type StaffFamily,
} from './staffRecordsModel';

export interface StaffBase {
  row: SchoolRecordRow;
  ends: boolean;
}

function ChoiceInput({ field, value, onChange }: { field: StaffField; value: string; onChange: (v: string) => void }) {
  const query = useChoices(field.choices!.key, field.choices!.load);
  return <ChoiceField label={field.label} value={value} onChange={onChange} query={query} />;
}

export function StaffRecordForm({
  family,
  organizationId,
  base,
  online,
  onDone,
}: {
  family: StaffFamily;
  organizationId: string;
  base: StaffBase | null;
  online: boolean;
  onDone: () => void;
}) {
  const spec = STAFF_FAMILIES[family];
  const fields: readonly StaffField[] = spec.fields;
  const [values, setValues] = useState<Record<string, string>>(base ? staffFormValues(fields, base.row) : {});
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const set = (name: string, value: string) => setValues((old) => ({ ...old, [name]: value }));

  const draft = useRecordAction<object>(
    (body, intent_id) => callOperation(spec.draft, { path: { organizationId }, data: { ...body, intent_id } }),
    ['school-records', family, organizationId],
    () => {
      setMessage('Draft saved. A second, named person must publish it.');
      setValues({});
      setReason('');
      onDone();
    },
  );

  const complete =
    effectiveFrom !== '' && reason.trim() !== '' && fields.every((f) => !f.required || (values[f.name] ?? '').trim() !== '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    draft.mutate({
      ...staffDraftBody(fields, values, base?.row ?? null),
      ...(base && family === 'milestone' ? { milestone_id: base.row.record_key } : {}),
      effective_from: new Date(effectiveFrom).toISOString(),
      reason: reason.trim(),
      ...(base?.ends ? { ends: true } : {}),
    });
  };

  const heading = !base ? 'New record' : base.ends ? 'End record' : 'Change record';
  return (
    <Stack component="form" noValidate onSubmit={submit} spacing={2} sx={{ maxWidth: 560 }}>
      <Typography component="h2" variant="h6">
        {heading}
      </Typography>
      {base && (
        <Button onClick={onDone} sx={{ alignSelf: 'flex-start' }}>
          Cancel
        </Button>
      )}
      {fields.map((field) => {
        const value = values[field.name] ?? '';
        if (field.type === 'choice') {
          return <ChoiceInput key={field.name} field={field} value={value} onChange={(v) => set(field.name, v)} />;
        }
        if (field.type === 'flag') {
          return (
            <FormControlLabel
              key={field.name}
              label={field.label}
              control={<Checkbox checked={value === 'true'} onChange={(e) => set(field.name, String(e.target.checked))} />}
            />
          );
        }
        return (
          <TextField
            key={field.name}
            label={field.label}
            required={field.required}
            type={field.type === 'number' ? 'number' : 'text'}
            multiline={field.type === 'lines'}
            minRows={field.type === 'lines' ? 3 : undefined}
            value={value}
            onChange={(e) => set(field.name, e.target.value)}
            inputProps={{ maxLength: field.maxLength, min: field.type === 'number' ? 0 : undefined }}
          />
        );
      })}
      <TextField
        label="Takes effect"
        type="datetime-local"
        required
        value={effectiveFrom}
        onChange={(e) => setEffectiveFrom(e.target.value)}
        InputLabelProps={{ shrink: true }}
      />
      <TextField label="Reason" required value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 500 }} />
      {message && (
        <Alert severity="success" role="status">
          {message}
        </Alert>
      )}
      {draft.isError && <Failure error={draft.error} />}
      <Button type="submit" variant="contained" disabled={!online || !complete || draft.isPending}>
        {draft.isPending ? 'Saving…' : 'Save draft'}
      </Button>
    </Stack>
  );
}
