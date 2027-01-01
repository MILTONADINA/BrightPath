/** Draft one academic period version. No value is defaulted or inferred. */
import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { fetchAcademicYearRows } from '@/lib/api/academic-list-pages';
import {
  PERIOD_DATES,
  PERIOD_MODELS,
  countPeriodVersions,
  draftPeriod,
  type PeriodRequest,
} from '@/lib/api/tertiary-academic-periods';
import { newIntentId } from '@/pages/tertiary/staff/staff-intent';

interface Year { id: string; name: string; start_date: string; end_date: string }

export function PeriodDraftForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [form, setForm] = useState<Record<string, string>>({});
  const years = useQuery({
    queryKey: ['period-years', organizationId],
    queryFn: () => fetchAcademicYearRows<Year>(),
  });
  const year = years.data?.find((row) => row.id === form.year);
  const name = form.name?.trim().normalize('NFC');
  const periodKey = year && name ? `${year.start_date.slice(0, 10)}-${name}` : '';
  const outside = year && ((form.start_date && form.start_date < year.start_date.slice(0, 10)) ||
    (form.end_date && form.end_date > year.end_date.slice(0, 10)));
  const intents = useRef(new Map<string, PeriodRequest>());
  const sending = useRef(false);
  const save = useMutation({
    mutationFn: async () => {
      const filled = Object.fromEntries(Object.keys(form).sort()
        .filter((key) => key !== 'year' && key !== 'name' && form[key].trim())
        .map((key) => [key, form[key].trim()]));
      const digest = JSON.stringify([organizationId, form.year, periodKey, filled]);
      const request: PeriodRequest = intents.current.get(digest) ?? {
        ...filled,
        intent_id: newIntentId(),
        organization_id: organizationId,
        period_key: periodKey,
        base_version: await countPeriodVersions(periodKey, organizationId),
      };
      intents.current.set(digest, request);
      await draftPeriod(request);
      intents.current.delete(digest);
    },
    onSettled: () => { sending.current = false; },
    onSuccess: async () => {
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
    if (sending.current || !periodKey || outside || periodKey.length > 64) return;
    sending.current = true;
    save.mutate();
  };

  if (years.isPending) return <Box role="status">Loading academic years</Box>;
  if (years.isError) return <ReadFailure error={years.error} onRetry={() => void years.refetch()} />;
  if (!years.data.length) return <Box role="status">Create an academic year before drafting a period.</Box>;

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      <TextField required select label="Academic year" value={form.year ?? ''} onChange={(e) => set('year', e.target.value)}>
        {years.data.map((row) => <MenuItem key={row.id} value={row.id}>{row.name}</MenuItem>)}
      </TextField>
      {field('name', 'Period name', 'text', true)}
      {periodKey.length > 64 && <Box role="alert">Use a shorter period name.</Box>}
      {outside && <Box role="alert">Choose dates inside the selected academic year.</Box>}
      <TextField select label="Period model" value={form.model ?? ''} onChange={(e) => set('model', e.target.value)}>
        {PERIOD_MODELS.map((model) => (
          <MenuItem key={model} value={model}>{model}</MenuItem>
        ))}
      </TextField>
      {field('timezone', 'Timezone (for example Africa/Nairobi)')}
      {PERIOD_DATES.map(([key, label]) => field(key, label, 'date'))}
      <WriteFailure error={save.error} />
      <Button type="submit" variant="contained" disabled={!periodKey || Boolean(outside) || periodKey.length > 64 || save.isPending} sx={{ minHeight: 48 }}>
        Save draft
      </Button>
    </Box>
  );
}
