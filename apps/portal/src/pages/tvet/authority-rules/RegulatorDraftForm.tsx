/** J160-AUTHORITY-DATA: draft one regulator authority version. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';
import { saveRegulatorDraft } from './authorityDraftsApi';
import { fetchRegulatorVersions } from './authorityRulesApi';
import { SourceFields, SubjectFields } from './DraftFormParts';
import { DraftWriteFailure } from './draftFeedback';
import { subjectsOf, useSubject } from './draftSubject';

const EMPTY = { country: '', from: '', ref: '', date: '' };

export function RegulatorDraftForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const versions = useQuery({
    queryKey: ['authority-rules', 'regulator-versions', organizationId],
    queryFn: () => fetchRegulatorVersions({ organizationId }),
  });
  const subjects = subjectsOf(
    (versions.data?.items ?? []).map((v) => ({
      id: v.regulator_id,
      name: v.regulator_name,
      version_no: v.version_no,
    }))
  );
  const subject = useSubject(organizationId, subjects);
  const [form, setForm] = useState(EMPTY);
  const { intentId, renew } = useIntentId(
    JSON.stringify([organizationId, subject.id, subject.name, subject.latest, form])
  );
  const save = useMutation({
    mutationFn: () =>
      saveRegulatorDraft(subject.id, {
        organization_id: organizationId,
        intent_id: intentId,
        base_version_no: subject.latest,
        regulator_name: subject.name,
        jurisdiction_country: form.country,
        effective_from: form.from,
        source_document_ref: form.ref,
        source_document_date: form.date,
      }),
    onSuccess: async () => {
      renew();
      setForm(EMPTY);
      await client.invalidateQueries({ queryKey: ['authority-rules'] });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      <SubjectFields kind="Regulator" subjects={subjects} subject={subject} />
      <TextField
        required
        label="Country code (two letters)"
        value={form.country}
        onChange={(event) => setForm({ ...form, country: event.target.value.toUpperCase() })}
        slotProps={{ htmlInput: { maxLength: 2, minLength: 2 } }}
      />
      <TextField
        required
        type="date"
        label="In force from"
        value={form.from}
        onChange={(event) => setForm({ ...form, from: event.target.value })}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <SourceFields value={form} onChange={(value) => setForm({ ...form, ...value })} />
      <Button type="submit" variant="contained" disabled={save.isPending} sx={{ minHeight: 48 }}>
        Save regulator draft
      </Button>
      <DraftWriteFailure error={save.error} />
      {save.isSuccess && (
        <Alert severity="success">Draft saved. Another person publishes it.</Alert>
      )}
    </Box>
  );
}
