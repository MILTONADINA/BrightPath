/** J160 (feature 91 FR-017, FR-018): publish a competency rule version. */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, MenuItem, TextField } from '@mui/material';
import { fetchProgrammeChoices } from '@/pages/tvet/authority-rules/authorityDraftsApi';
import { fetchCertificationRuleVersions } from '@/pages/tvet/authority-rules/authorityRulesApi';
import { RULE_OPERATIONS } from './api';
import { PROVENANCE_FIELDS, provenance, until } from './fields';
import { RequestSection, type RequestKind } from './RequestSection';

export function RuleTab({ schoolId, personId }: { schoolId: string; personId: string }) {
  const [programme, setProgramme] = useState('');
  // ponytail: the first page of 50 programmes and versions; page when a school passes that.
  const programmes = useQuery({
    queryKey: ['tvet-rule-programmes', schoolId],
    queryFn: () => fetchProgrammeChoices(schoolId, null),
    retry: false,
  });
  const versions = useQuery({
    queryKey: ['tvet-rule-sources', schoolId, programme],
    queryFn: () =>
      fetchCertificationRuleVersions(programme, { organizationId: schoolId }),
    enabled: programme !== '',
    retry: false,
  });
  const kinds: RequestKind[] = programme
    ? [
        {
          label: 'Draft a rule version',
          fields: [
            { name: 'rule_key', label: 'Rule key' },
            { name: 'base_version', label: 'Version being replaced (0 for none)', type: 'number' },
            {
              name: 'certification_rule_version_id',
              label: 'Certification rule version',
              type: 'select',
              options: (versions.data?.items ?? []).map((row) => ({
                value: row.id,
                label: `Version ${row.version_no} · ${row.source_document_ref}`,
              })),
            },
            { name: 'accreditor_ref', label: 'Accreditor reference' },
            { name: 'mapping_evidence_ref', label: 'Mapping evidence reference' },
            {
              name: 'definition',
              label: 'Rule definition (JSON)',
              multiline: true,
              helper: 'Components, composition and policy exactly as the institution states them.',
            },
            until,
            ...PROVENANCE_FIELDS,
          ],
          body: (values) => ({
            programme_id: programme,
            rule_key: values.rule_key,
            base_version: Number(values.base_version),
            certification_rule_version_id: values.certification_rule_version_id,
            accreditor_ref: values.accreditor_ref,
            mapping_evidence_ref: values.mapping_evidence_ref,
            definition: parseObject(values.definition),
            ...provenance(values),
          }),
        },
      ]
    : [];
  const failed = programmes.isError ? programmes : versions.isError ? versions : null;
  return (
    <RequestSection
      operations={RULE_OPERATIONS}
      schoolId={schoolId}
      personId={personId}
      kinds={kinds}
    >
      {failed && (
        <Alert
          severity="error"
          role="alert"
          action={<Button onClick={() => void failed.refetch()}>Try again</Button>}
        >
          Could not load. Try again.
        </Alert>
      )}
      <TextField
        select
        label="Programme for a new draft"
        value={programme}
        onChange={(event) => setProgramme(event.target.value)}
      >
        {(programmes.data?.items ?? []).map((row) => (
          <MenuItem key={row.id} value={row.id}>
            {row.name}
          </MenuItem>
        ))}
      </TextField>
    </RequestSection>
  );
}

/** Text that is not a JSON object goes as it is; the server refuses it. */
function parseObject(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
