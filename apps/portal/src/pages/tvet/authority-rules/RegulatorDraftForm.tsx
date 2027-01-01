/** J160-AUTHORITY-DATA: draft one regulator authority version. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { saveRegulatorDraft } from './authorityDraftsApi';
import { fetchRegulatorVersions } from './authorityRulesApi';
import { SourceFields, SubjectFields } from './DraftFormParts';
import { DraftReadFailure, DraftWriteFailure } from './draftFeedback';
import { subjectsOf, useSubject } from './draftSubject';
import { usePagedList } from './usePagedList';

const EMPTY = { country: '', from: '', ref: '', date: '' };

export function RegulatorDraftForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const versions = usePagedList(['regulator-versions', organizationId], (cursor) =>
    fetchRegulatorVersions({ organizationId, cursor })
  );
  const subjects = subjectsOf(
    versions.items.map((v) => ({
      id: v.regulator_id,
      name: v.regulator_name,
      version_no: v.version_no,
    }))
  );
  const subject = useSubject(organizationId, 'Regulator', subjects);
  const [form, setForm] = useState(EMPTY);
  const save = useMutation({
    mutationFn: () =>
      saveRegulatorDraft(subject.id, {
        organization_id: organizationId,
        base_version_no: subject.latest,
        regulator_name: subject.name,
        jurisdiction_country: form.country,
        effective_from: form.from,
        source_document_ref: form.ref,
        source_document_date: form.date,
      }),
    onSuccess: async () => {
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
      {versions.isError && <DraftReadFailure error={versions.error} onRetry={versions.retry} />}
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
