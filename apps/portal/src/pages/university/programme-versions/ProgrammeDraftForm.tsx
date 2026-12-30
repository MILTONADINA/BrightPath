/** Draft a new academic programme, or the next version of an existing one. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { backendApi } from '@/lib/api/backendApi';
import { draftProgramme, listProgrammes, type ProgrammeDraftInput } from '@/lib/api/academic-programmes';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';

interface Named {
  id: string;
  name: string;
}

const EMPTY = {
  programme_id: '', department_id: '', code: '', name: '', program_type: '',
  duration_years: '', total_credits: '', effective_from: '', reason: '',
};

export function ProgrammeDraftForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [offered, setOffered] = useState(true);
  const departments = useQuery({
    queryKey: ['programme-versions', 'departments', organizationId],
    queryFn: async (): Promise<Named[]> => (await backendApi.get('/university/departments')).data,
  });
  const programmes = useQuery({
    queryKey: ['programme-versions', 'programmes', organizationId],
    queryFn: () => listProgrammes(organizationId),
  });
  const current = programmes.data?.items.find((p) => p.id === form.programme_id);
  const input: ProgrammeDraftInput = {
    organization_id: organizationId,
    programme_id: form.programme_id || undefined,
    department_id: form.department_id,
    code: form.code,
    name: form.name,
    program_type: form.program_type,
    duration_years: form.duration_years,
    total_credits: Number(form.total_credits),
    is_offered: offered,
    effective_from: form.effective_from ? new Date(form.effective_from).toISOString() : '',
    base_version: current?.version_no ?? 0,
    reason: form.reason,
  };
  const { intentId, renew } = useIntentId(JSON.stringify(input));
  const save = useMutation({
    mutationFn: () => draftProgramme(input, intentId),
    onSuccess: async () => {
      renew();
      setForm(EMPTY);
      await client.invalidateQueries({ queryKey: ['programme-versions'] });
    },
  });

  const field = (key: keyof typeof EMPTY, label: string, type = 'text') => (
    <TextField
      label={label}
      type={type}
      required
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      slotProps={type === 'datetime-local' ? { inputLabel: { shrink: true } } : undefined}
    />
  );
  const pick = (id: string) => {
    const found = programmes.data?.items.find((p) => p.id === id);
    setForm({
      ...form,
      programme_id: id,
      code: found?.code ?? '',
      name: found?.name ?? '',
      program_type: found?.program_type ?? '',
      duration_years: found?.duration_years ?? '',
      total_credits: found ? String(found.total_credits) : '',
    });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      {departments.isError && <ReadFailure error={departments.error} onRetry={() => void departments.refetch()} />}
      {programmes.isError && <ReadFailure error={programmes.error} onRetry={() => void programmes.refetch()} />}
      <TextField select label="Programme" value={form.programme_id} onChange={(e) => pick(e.target.value)}>
        <MenuItem value="">New programme</MenuItem>
        {(programmes.data?.items ?? []).map((p) => (
          <MenuItem key={p.id} value={p.id}>{`${p.code} - ${p.name}`}</MenuItem>
        ))}
      </TextField>
      <TextField
        select
        required
        label="Department"
        value={form.department_id}
        onChange={(e) => setForm({ ...form, department_id: e.target.value })}
      >
        {(departments.data ?? []).map((d) => (
          <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
        ))}
      </TextField>
      {field('code', 'Programme code')}
      {field('name', 'Programme name')}
      {field('program_type', 'Programme type')}
      {field('duration_years', 'Duration in years (for example 3.0)')}
      {field('total_credits', 'Total credits', 'number')}
      {field('effective_from', 'Effective from', 'datetime-local')}
      {field('reason', 'Reason')}
      <FormControlLabel
        control={<Checkbox checked={offered} onChange={(e) => setOffered(e.target.checked)} />}
        label="The school offers this programme"
      />
      <WriteFailure error={save.error} />
      <Button type="submit" variant="contained" disabled={save.isPending} sx={{ minHeight: 48 }}>
        Save draft
      </Button>
    </Box>
  );
}
