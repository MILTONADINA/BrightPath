/**
 * Draft a participation indicator definition. The raw count sources and the one
 * formula are the closed set the server accepts (feature 63, O-63-1).
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ChoiceField, Failure, useChoices } from './RecordStates';
import { callOperation, type Choice } from './recordApi';
import { useRecordAction } from './useRecordAction';

const SOURCES: Choice[] = [
  { value: 'submissions_on_time', label: 'Submissions on time' },
  { value: 'materials_opened', label: 'Materials opened' },
  { value: 'forum_posts', label: 'Forum posts' },
];

const EMPTY = { code: '', window_days: '', permitted_use: '', effective_from: '', effective_to: '', reason: '', evidence_ref: '', evidence_provenance: '' };

const TEXT_FIELDS: { name: keyof typeof EMPTY; label: string; type?: string; optional?: boolean; maxLength?: number }[] = [
  { name: 'code', label: 'Indicator code', maxLength: 100 },
  { name: 'window_days', label: 'Window in days (1 to 366)', type: 'number' },
  { name: 'permitted_use', label: 'Permitted use', maxLength: 500 },
  { name: 'effective_from', label: 'Takes effect', type: 'datetime-local' },
  { name: 'effective_to', label: 'Stops (optional)', type: 'datetime-local', optional: true },
  { name: 'reason', label: 'Reason', maxLength: 2000 },
  { name: 'evidence_ref', label: 'Evidence reference', maxLength: 500 },
  { name: 'evidence_provenance', label: 'Where the evidence comes from', maxLength: 500 },
];

export function ParticipationDefinitionForm({
  schoolId,
  online,
  corrects,
}: {
  schoolId: string;
  online: boolean;
  corrects: Choice[];
}) {
  const [values, setValues] = useState(EMPTY);
  const [inputs, setInputs] = useState<string[]>([]);
  const [baseId, setBaseId] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const baseQuery = useChoices(`participation-bases:${schoolId}:${corrects.map((c) => c.value).join(',')}`, () =>
    Promise.resolve(corrects),
  );

  const draft = useRecordAction<object>(
    (body, intent_id) =>
      callOperation('ParticipationDefinitionController_draft', { params: { schoolId }, data: { ...body, intent_id } }),
    ['participation-definitions', schoolId],
    () => {
      setMessage('Draft saved. A second, named person must publish it.');
      setValues(EMPTY);
      setInputs([]);
      setBaseId('');
    },
  );

  const complete = inputs.length > 0 && TEXT_FIELDS.every((f) => f.optional || values[f.name].trim() !== '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    draft.mutate({
      code: values.code.trim(),
      inputs,
      window_days: Number(values.window_days),
      formula_ref: 'raw_count_sum',
      permitted_use: values.permitted_use.trim(),
      effective_from: new Date(values.effective_from).toISOString(),
      ...(values.effective_to ? { effective_to: new Date(values.effective_to).toISOString() } : {}),
      reason: values.reason.trim(),
      evidence_ref: values.evidence_ref.trim(),
      evidence_provenance: values.evidence_provenance.trim(),
      ...(baseId ? { base_definition_id: baseId } : {}),
    });
  };

  return (
    <Stack component="form" noValidate onSubmit={submit} spacing={2} sx={{ maxWidth: 560 }}>
      <Typography component="h2" variant="h6">
        New draft
      </Typography>
      <FormGroup aria-label="Raw counts to add up">
        <FormLabel>Raw counts to add up</FormLabel>
        {SOURCES.map((source) => (
          <FormControlLabel
            key={source.value}
            label={source.label}
            control={
              <Checkbox
                checked={inputs.includes(source.value)}
                onChange={(e) =>
                  setInputs((old) => (e.target.checked ? [...old, source.value] : old.filter((v) => v !== source.value)))
                }
              />
            }
          />
        ))}
      </FormGroup>
      {TEXT_FIELDS.map((field) => (
        <TextField
          key={field.name}
          label={field.label}
          type={field.type ?? 'text'}
          required={!field.optional}
          value={values[field.name]}
          onChange={(e) => setValues((old) => ({ ...old, [field.name]: e.target.value }))}
          inputProps={{ maxLength: field.maxLength }}
          InputLabelProps={field.type === 'datetime-local' ? { shrink: true } : undefined}
        />
      ))}
      <ChoiceField label="Corrects version (optional)" value={baseId} onChange={setBaseId} query={baseQuery} optional />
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
