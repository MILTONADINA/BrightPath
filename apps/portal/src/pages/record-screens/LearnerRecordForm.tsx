/** Draft a new record, or a new version of the record picked from the list. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ChoiceField, Failure, useChoices } from './RecordStates';
import { callOperation, studentChoices, teamChoices } from './recordApi';
import { useRecordAction } from './useRecordAction';
import { contentOf, FAMILIES, formValuesOf, keptOf, type LearnerFamily, type LearnerRecordRow } from './learnerRecordsModel';

export function LearnerRecordForm({
  family,
  base,
  online,
  onDone,
}: {
  family: LearnerFamily;
  base: LearnerRecordRow | null;
  online: boolean;
  onDone: () => void;
}) {
  const spec = FAMILIES[family];
  const [studentId, setStudentId] = useState(base?.student_id ?? '');
  const [values, setValues] = useState<Record<string, string>>(base ? formValuesOf(family, base) : {});
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const students = useChoices('students', studentChoices);
  const teams = useChoices('teams', teamChoices, family === 'sports-team-membership');

  const draft = useRecordAction<object>(
    (body, intent_id) => callOperation(spec.draftKey, { data: { ...body, intent_id } }),
    ['learner-records', family],
    () => {
      setMessage('Draft saved. A second, named person must publish it.');
      setValues({});
      setReason('');
      onDone();
    },
  );

  const complete = studentId !== '' && spec.fields.every((f) => !f.required || (values[f.name] ?? '').trim() !== '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    draft.mutate({
      student_id: studentId,
      ...(base ? { record_id: base.record_id, base_version: base.version } : {}),
      ...(reason.trim() ? { reason: reason.trim() } : {}),
      // The year and term have no field here; a change keeps the row's own.
      [spec.contentKey]: { ...keptOf(base), ...contentOf(family, values) },
    });
  };

  return (
    <Stack component="form" noValidate onSubmit={submit} spacing={2} sx={{ maxWidth: 560 }}>
      <Typography component="h2" variant="h6">
        {base ? `Change record (from version ${base.version})` : 'New record'}
      </Typography>
      {base ? (
        <Button onClick={onDone} sx={{ alignSelf: 'flex-start' }}>
          Cancel change
        </Button>
      ) : null}
      <ChoiceField label="Learner" value={studentId} onChange={setStudentId} query={students} />
      {spec.fields.map((field) =>
        field.type === 'team' ? (
          <ChoiceField
            key={field.name}
            label={field.label}
            value={values[field.name] ?? ''}
            onChange={(v) => setValues((old) => ({ ...old, [field.name]: v }))}
            query={teams}
          />
        ) : (
          <TextField
            key={field.name}
            label={field.label}
            required={field.required}
            type={field.type ?? 'text'}
            value={values[field.name] ?? ''}
            onChange={(e) => setValues((old) => ({ ...old, [field.name]: e.target.value }))}
            inputProps={{ maxLength: field.maxLength, min: field.type === 'number' ? 0 : undefined }}
            InputLabelProps={field.type === 'date' ? { shrink: true } : undefined}
          />
        ),
      )}
      <TextField label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 500 }} />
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
