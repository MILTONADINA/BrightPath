/** J160-AUTHORITY-DATA: draft one accreditor vocabulary version. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { saveVocabularyDraft } from './authorityDraftsApi';
import { fetchVocabularyVersions } from './authorityRulesApi';
import { SourceFields, SubjectFields } from './DraftFormParts';
import { DraftReadFailure, DraftWriteFailure } from './draftFeedback';
import { subjectsOf, useSubject } from './draftSubject';
import { usePagedList } from './usePagedList';

const EMPTY = { competencies: '', terms: '', ref: '', date: '' };

/** "key, text" per line; null when a line has no comma or an empty side. */
function pairs(raw: string): [string, string][] | null {
  const lines = raw.split('\n').filter((line) => line.trim() !== '');
  const read = lines.map((line): [string, string] => {
    const at = line.indexOf(',');
    return at < 0 ? ['', ''] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  });
  return read.length > 0 && read.every(([key, text]) => key && text) ? read : null;
}

export function VocabularyDraftForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const versions = usePagedList(['vocabulary-versions', organizationId], (cursor) =>
    fetchVocabularyVersions({ organizationId, cursor })
  );
  const subjects = subjectsOf(
    versions.items.map((v) => ({
      id: v.accreditor_id,
      name: v.accreditor_name,
      version_no: v.version_no,
    }))
  );
  const subject = useSubject(organizationId, 'Accreditor', subjects);
  const [form, setForm] = useState(EMPTY);
  const [unread, setUnread] = useState(false);
  const competencies = pairs(form.competencies);
  const terms = pairs(form.terms);
  const save = useMutation({
    mutationFn: () =>
      saveVocabularyDraft(subject.id, {
        organization_id: organizationId,
        base_version_no: subject.latest,
        accreditor_name: subject.name,
        competencies: (competencies ?? []).map(([code, title]) => ({
          code,
          title,
          status: 'active',
        })),
        result_terms: (terms ?? []).map(([term, label]) => ({ term, label })),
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
    const readable = competencies !== null && terms !== null;
    setUnread(!readable);
    if (readable) save.mutate();
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      {versions.isError && <DraftReadFailure error={versions.error} onRetry={versions.retry} />}
      <SubjectFields kind="Accreditor" subjects={subjects} subject={subject} />
      <TextField
        required
        multiline
        minRows={3}
        label="Competencies"
        helperText="One per line: code, title"
        value={form.competencies}
        onChange={(event) => setForm({ ...form, competencies: event.target.value })}
      />
      <TextField
        required
        multiline
        minRows={2}
        label="Result terms"
        helperText="One per line: term, label"
        value={form.terms}
        onChange={(event) => setForm({ ...form, terms: event.target.value })}
      />
      <SourceFields value={form} onChange={(value) => setForm({ ...form, ...value })} />
      <Button type="submit" variant="contained" disabled={save.isPending} sx={{ minHeight: 48 }}>
        Save accreditor draft
      </Button>
      {unread && (
        <Alert severity="error" role="alert">
          Each line needs two parts separated by a comma.
        </Alert>
      )}
      <DraftWriteFailure error={save.error} />
      {save.isSuccess && (
        <Alert severity="success">Draft saved. Another person publishes it.</Alert>
      )}
    </Box>
  );
}
