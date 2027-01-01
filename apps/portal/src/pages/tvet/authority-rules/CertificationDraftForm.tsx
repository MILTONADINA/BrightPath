/** J160-CERTIFICATION-SOURCE: draft one certification rule version. Every reference is picked. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { saveCertificationDraft } from './authorityDraftsApi';
import {
  fetchCertificationRuleVersions,
  fetchRegulatorVersions,
  fetchVocabularyVersions,
  type CompositionRule,
} from './authorityRulesApi';
import { componentsOf, NO_EVIDENCE } from './certificationEvidence';
import { EvidenceFields } from './CertificationEvidenceFields';
import { SourceFields } from './DraftFormParts';
import { DraftReadFailure, DraftWriteFailure } from './draftFeedback';
import { usePagedList } from './usePagedList';

const EMPTY = {
  regulator: '',
  vocabulary: '',
  operator: 'all_of' as CompositionRule['operator'],
  theory: NO_EVIDENCE,
  practical: NO_EVIDENCE,
  award: '',
  refused: '',
  ref: '',
  date: '',
};

export function CertificationDraftForm({
  organizationId,
  programmeId,
}: {
  organizationId: string;
  programmeId: string;
}) {
  const client = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const regulators = usePagedList(['regulator-versions', organizationId], (cursor) =>
    fetchRegulatorVersions({ organizationId, cursor })
  );
  const vocabularies = usePagedList(['vocabulary-versions', organizationId], (cursor) =>
    fetchVocabularyVersions({ organizationId, cursor })
  );
  const rules = usePagedList(['certification-rules', organizationId, programmeId], (cursor) =>
    fetchCertificationRuleVersions(programmeId, { organizationId, cursor })
  );
  const terms = vocabularies.items.find((v) => v.id === form.vocabulary)?.result_terms ?? [];
  const components = componentsOf(form.theory, form.practical);
  const complete =
    form.regulator !== '' &&
    form.vocabulary !== '' &&
    components !== null &&
    form.award !== '' &&
    form.refused !== '' &&
    form.award !== form.refused;
  const save = useMutation({
    mutationFn: () =>
      saveCertificationDraft(programmeId, {
        organization_id: organizationId,
        base_version_no: rules.items.reduce((most, v) => Math.max(most, v.version_no), 0),
        regulator_authority_version_id: form.regulator,
        accreditor_vocabulary_version_id: form.vocabulary,
        composition_rule: {
          operator: form.operator,
          components: components ?? [],
          award_term: form.award,
          not_awarded_term: form.refused,
        },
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
    if (complete) save.mutate();
  };
  const failed = [regulators, vocabularies, rules].find((list) => list.isError);
  const pick = (
    label: string,
    value: string,
    options: { id: string; name: string }[],
    onPick: (id: string) => void
  ) => (
    <TextField select required label={label} value={value} onChange={(e) => onPick(e.target.value)}>
      {options.map((option) => (
        <MenuItem key={option.id} value={option.id}>
          {option.name}
        </MenuItem>
      ))}
    </TextField>
  );
  const termOptions = terms.map((t) => ({ id: t.term, name: t.label }));

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      {failed && <DraftReadFailure error={failed.error} onRetry={failed.retry} />}
      {pick(
        'Regulator authority for the rule',
        form.regulator,
        regulators.items.map((v) => ({
          id: v.id,
          name: `${v.regulator_name}, version ${v.version_no}`,
        })),
        (regulator) => setForm({ ...form, regulator })
      )}
      {pick(
        'Vocabulary for the rule',
        form.vocabulary,
        vocabularies.items.map((v) => ({
          id: v.id,
          name: `${v.accreditor_name}, version ${v.version_no}`,
        })),
        (vocabulary) =>
          setForm({
            ...form,
            vocabulary,
            theory: NO_EVIDENCE,
            practical: NO_EVIDENCE,
            award: '',
            refused: '',
          })
      )}
      <EvidenceFields
        name="Theory"
        value={form.theory}
        terms={terms}
        onChange={(theory) => setForm({ ...form, theory })}
      />
      <EvidenceFields
        name="Practical"
        value={form.practical}
        terms={terms}
        onChange={(practical) => setForm({ ...form, practical })}
      />
      {pick(
        'Evidence needed',
        form.operator,
        [
          { id: 'all_of', name: 'All of the above' },
          { id: 'any_of', name: 'Any one of the above' },
        ],
        (operator) => setForm({ ...form, operator: operator as CompositionRule['operator'] })
      )}
      {pick('Awarded result', form.award, termOptions, (award) => setForm({ ...form, award }))}
      {pick('Not awarded result', form.refused, termOptions, (refused) =>
        setForm({ ...form, refused })
      )}
      <SourceFields value={form} onChange={(value) => setForm({ ...form, ...value })} />
      <Button
        type="submit"
        variant="contained"
        disabled={save.isPending || !complete}
        sx={{ minHeight: 48 }}
      >
        Save certification rule draft
      </Button>
      <DraftWriteFailure error={save.error} />
      {save.isSuccess && (
        <Alert severity="success">Draft saved. Another person publishes it.</Alert>
      )}
    </Box>
  );
}
