/** J162: ask to invalidate one component outcome of a learner. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { readInvalidationChoices, submitInvalidation } from '@/lib/api/tvet/rule-publication';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';
import { formField, instant, type Form } from './fields';

export function InvalidationRequestForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [form, setForm] = useState<Form>({});
  const studentId = form.student_id ?? '';
  const choices = useQuery({
    queryKey: ['tvet-rule-publication', 'invalidation-choices', organizationId, form.search ?? '', studentId],
    queryFn: () => readInvalidationChoices(organizationId, form.search ?? '', studentId),
  });
  const outcomes = (choices.data?.outcomes ?? []).map((o) => ({
    id: o.id,
    ruleVersionId: o.rule_version_id,
    label: `${o.component_key}: ${o.value} (${new Date(o.recorded_at).toLocaleDateString()})`,
  }));
  const { intentId, renew } = useIntentId(JSON.stringify([organizationId, form]));
  const save = useMutation({
    mutationFn: () => {
      const chosen = outcomes.find((o) => o.id === form.outcome_id);
      return submitInvalidation({
        intent_id: intentId,
        organization_id: organizationId,
        reason: form.reason ?? '',
        evidence_ref: form.evidence_ref ?? '',
        effective_from: instant(form.effective_from) ?? '',
        outcome_id: form.outcome_id ?? '',
        expected_rule_version_id: chosen?.ruleVersionId ?? '',
      });
    },
    onSuccess: async () => {
      renew();
      setForm({});
      await client.invalidateQueries({ queryKey: ['tvet-rule-publication'] });
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  const select = (key: string, label: string, options: { id: string; label: string }[]) => (
    <TextField
      select
      required
      label={label}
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
      {formField(form, setForm, 'search', 'Search learner', { optional: true })}
      {select(
        'student_id',
        'Learner',
        choices.data?.learners ?? [],
      )}
      {select('outcome_id', 'Outcome to invalidate', outcomes)}
      {formField(form, setForm, 'effective_from', 'Effective from', { type: 'datetime-local' })}
      {formField(form, setForm, 'reason', 'Reason')}
      {formField(form, setForm, 'evidence_ref', 'Evidence reference')}
      <WriteFailure error={save.error} />
      <Button type="submit" variant="contained" disabled={save.isPending} sx={{ minHeight: 48 }}>
        Submit for review
      </Button>
    </Box>
  );
}
