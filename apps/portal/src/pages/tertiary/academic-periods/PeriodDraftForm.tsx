/** Draft one academic period version. No value is defaulted or inferred. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { WriteFailure } from '@/components/tertiary/request-feedback';
import {
  PERIOD_DATES,
  PERIOD_MODELS,
  countPeriodVersions,
  draftPeriod,
  type PeriodRequest,
} from '@/lib/api/tertiary-academic-periods';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';

export function PeriodDraftForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [form, setForm] = useState<Record<string, string>>({});
  const { intentId, renew } = useIntentId(JSON.stringify([organizationId, form]));
  const save = useMutation({
    mutationFn: async () => {
      const filled = Object.fromEntries(Object.entries(form).filter(([, value]) => value !== ''));
      const periodKey = form.period_key ?? '';
      const request: PeriodRequest = {
        ...filled,
        intent_id: intentId,
        organization_id: organizationId,
        period_key: periodKey,
        base_version: await countPeriodVersions(periodKey, organizationId),
      };
      await draftPeriod(request);
    },
    onSuccess: async () => {
      renew();
      setForm({});
      await client.invalidateQueries({ queryKey: ['academic-period-drafts'] });
    },
  });

  const set = (key: string, value: string) => setForm((prev) => ({ ...prev, [key]: value }));
  const field = (key: string, label: string, type = 'text', required = false) => (
    <TextField
      key={key}
      label={label}
      type={type}
      required={required}
      value={form[key] ?? ''}
      onChange={(e) => set(key, e.target.value)}
      slotProps={type === 'date' ? { inputLabel: { shrink: true } } : undefined}
    />
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      {field('period_key', 'Period key (for example 2027-S1)', 'text', true)}
      <TextField select label="Period model" value={form.model ?? ''} onChange={(e) => set('model', e.target.value)}>
        {PERIOD_MODELS.map((model) => (
          <MenuItem key={model} value={model}>{model}</MenuItem>
        ))}
      </TextField>
      {field('timezone', 'Timezone (for example Africa/Nairobi)')}
      {PERIOD_DATES.map(([key, label]) => field(key, label, 'date'))}
      <WriteFailure error={save.error} />
      <Button type="submit" variant="contained" disabled={save.isPending} sx={{ minHeight: 48 }}>
        Save draft
      </Button>
    </Box>
  );
}
