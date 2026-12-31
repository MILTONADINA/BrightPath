/** J160: draft a competency rule version and read the published history. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { listRulePublications, readRuleChoices, submitRule } from '@/lib/api/tvet/rule-publication';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';
import { formField, instant, type Form } from './fields';

function parseDefinition(text: string): Record<string, unknown> {
  const value: unknown = JSON.parse(text);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('The definition must be a JSON object');
  }
  return value as Record<string, unknown>;
}

export function RuleRequestForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [form, setForm] = useState<Form>({});
  const programmeId = form.programme_id ?? '';
  const ruleKey = form.rule_key ?? '';
  const choices = useQuery({
    queryKey: ['tvet-rule-publication', 'rule-choices', organizationId, programmeId],
    queryFn: () => readRuleChoices(organizationId, programmeId),
  });
  const history = useQuery({
    queryKey: ['tvet-rule-publication', 'history', organizationId, programmeId, ruleKey],
    enabled: programmeId !== '' && ruleKey.trim() !== '',
    queryFn: () => listRulePublications(organizationId, programmeId, ruleKey),
  });
  const { intentId, renew } = useIntentId(JSON.stringify([organizationId, form]));
  const save = useMutation({
    mutationFn: async () => {
      const published = await listRulePublications(organizationId, programmeId, ruleKey);
      await submitRule({
        intent_id: intentId,
        organization_id: organizationId,
        reason: form.reason ?? '',
        evidence_ref: form.evidence_ref ?? '',
        effective_from: instant(form.effective_from) ?? '',
        effective_until: instant(form.effective_until),
        programme_id: programmeId,
        rule_key: ruleKey,
        base_version: Math.max(0, ...published.map((row) => row.version_no)),
        certification_rule_version_id: form.certification_rule_version_id ?? '',
        accreditor_ref: form.accreditor_ref ?? '',
        mapping_evidence_ref: form.mapping_evidence_ref ?? '',
        definition: parseDefinition(form.definition ?? ''),
      });
    },
    onSuccess: async () => {
      renew();
      setForm({});
      await client.invalidateQueries({ queryKey: ['tvet-rule-publication'] });
    },
  });

  // Every rule version binds a certification rule version the drafter recorded.
  if (choices.data && choices.data.programmes.length === 0) {
    return (
      <Alert severity="info">
        You have no certification rule version to draft from, so a competency rule cannot be drafted
        yet.
      </Alert>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  const select = (
    key: string,
    label: string,
    options: { id: string; label: string }[],
    helperText?: string,
  ) => (
    <TextField
      select
      required
      label={label}
      helperText={helperText}
      value={form[key] ?? ''}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    >
      {options.map((option) => (
        <MenuItem key={option.id} value={option.id}>{option.label}</MenuItem>
      ))}
    </TextField>
  );

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      {choices.isError && <ReadFailure error={choices.error} onRetry={() => void choices.refetch()} />}
      {history.isError && <ReadFailure error={history.error} onRetry={() => void history.refetch()} />}
      {select(
        'programme_id',
        'Programme',
        (choices.data?.programmes ?? []).map((p) => ({ id: p.id, label: p.name })),
      )}
      {formField(form, setForm, 'rule_key', 'Rule name')}
      {history.data && (
        <Typography variant="body2">
          {history.data.length === 0
            ? 'No published version of this rule.'
            : `Published: ${history.data.map((row) => `version ${row.version_no} (${row.accreditor_ref})`).join(', ')}`}
        </Typography>
      )}
      {select(
        'certification_rule_version_id',
        'Certification rule version',
        (choices.data?.certification_rule_versions ?? []).map((row) => ({
          id: row.id,
          label: `Version ${row.version_no}: ${row.source}`,
        })),
        'Recorded by the school.',
      )}
      {formField(form, setForm, 'accreditor_ref', 'Accreditor reference')}
      {formField(form, setForm, 'mapping_evidence_ref', 'Mapping evidence reference')}
      {formField(form, setForm, 'definition', 'Rule definition (JSON object)', { multiline: true })}
      {formField(form, setForm, 'effective_from', 'Effective from', { type: 'datetime-local' })}
      {formField(form, setForm, 'effective_until', 'Effective until (optional)', {
        type: 'datetime-local',
        optional: true,
      })}
      {formField(form, setForm, 'reason', 'Reason')}
      {formField(form, setForm, 'evidence_ref', 'Evidence reference')}
      <WriteFailure error={save.error} />
      <Button type="submit" variant="contained" disabled={save.isPending} sx={{ minHeight: 48 }}>
        Submit for review
      </Button>
    </Box>
  );
}
