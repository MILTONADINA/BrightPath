/** Draft a new programme, or a new version of the programme picked from the list. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ChoiceField, Failure, useChoices } from './RecordStates';
import { callOperation, academicDepartmentChoices } from './recordApi';
import { useRecordAction } from './useRecordAction';
import type { ProgrammeItem } from './programmeApi';

const FIELDS = [
  { name: 'code', label: 'Code', maxLength: 50 },
  { name: 'name', label: 'Name', maxLength: 255 },
  { name: 'program_type', label: 'Programme type', maxLength: 100 },
  { name: 'duration_years', label: 'Duration in years, for example 3.0', maxLength: 6 },
  { name: 'total_credits', label: 'Total credits', type: 'number' },
  { name: 'description', label: 'Description (optional)', optional: true, maxLength: 4000 },
  { name: 'requirements', label: 'Entry requirements (optional)', optional: true, maxLength: 4000 },
  { name: 'effective_from', label: 'Takes effect', type: 'datetime-local' },
  { name: 'reason', label: 'Reason', maxLength: 500 },
] as const;

type FieldName = (typeof FIELDS)[number]['name'];

export function AcademicProgrammeForm({
  organizationId,
  base,
  online,
  onDone,
}: {
  organizationId: string;
  base: ProgrammeItem | null;
  online: boolean;
  onDone: () => void;
}) {
  const [values, setValues] = useState<Record<FieldName, string>>({
    code: base?.code ?? '',
    name: base?.name ?? '',
    program_type: base?.program_type ?? '',
    duration_years: base?.duration_years ?? '',
    total_credits: base ? String(base.total_credits) : '',
    description: base?.description ?? '',
    requirements: base?.requirements ?? '',
    effective_from: '',
    reason: '',
  });
  const [departmentId, setDepartmentId] = useState('');
  const [offered, setOffered] = useState(base?.is_offered ?? true);
  const [message, setMessage] = useState<string | null>(null);
  const departments = useChoices('academic-departments', academicDepartmentChoices);

  const draft = useRecordAction<object>(
    (body, intent) =>
      callOperation('AcademicProgrammeController_draft', { data: body, headers: { 'Idempotency-Key': intent } }),
    ['academic-programmes', organizationId],
    () => {
      setMessage('Draft saved. A second, named person must publish it.');
      onDone();
    },
  );

  const complete = departmentId !== '' && FIELDS.every((f) => 'optional' in f || values[f.name].trim() !== '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    draft.mutate({
      organization_id: organizationId,
      ...(base ? { programme_id: base.id } : {}),
      department_id: departmentId,
      code: values.code.trim(),
      name: values.name.trim(),
      program_type: values.program_type.trim(),
      duration_years: values.duration_years.trim(),
      total_credits: Number(values.total_credits),
      ...(values.description.trim() ? { description: values.description.trim() } : {}),
      ...(values.requirements.trim() ? { requirements: values.requirements.trim() } : {}),
      is_offered: offered,
      effective_from: new Date(values.effective_from).toISOString(),
      base_version: base?.version_no ?? 0,
      reason: values.reason.trim(),
    });
  };

  return (
    <Stack component="form" noValidate onSubmit={submit} spacing={2} sx={{ maxWidth: 560 }}>
      <Typography component="h2" variant="h6">
        {base ? `New version of ${base.name}` : 'New programme'}
      </Typography>
      {base && (
        <Button onClick={onDone} sx={{ alignSelf: 'flex-start' }}>
          Cancel
        </Button>
      )}
      <ChoiceField label="Department" value={departmentId} onChange={setDepartmentId} query={departments} />
      {FIELDS.map((field) => (
        <TextField
          key={field.name}
          label={field.label}
          required={!('optional' in field)}
          type={'type' in field ? field.type : 'text'}
          value={values[field.name]}
          onChange={(e) => setValues((old) => ({ ...old, [field.name]: e.target.value }))}
          inputProps={{ maxLength: 'maxLength' in field ? field.maxLength : undefined }}
          InputLabelProps={field.name === 'effective_from' ? { shrink: true } : undefined}
        />
      ))}
      <FormControlLabel
        label="The school offers this programme (clear to end the offering)"
        control={<Checkbox checked={offered} onChange={(e) => setOffered(e.target.checked)} />}
      />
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
