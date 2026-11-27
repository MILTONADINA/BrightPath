/**
 * FR-006 administrator form: propose a regional chapter. Only a coarse
 * location (country or ISO 3166-2 region) plus a purpose grant and a cohort
 * grant reference are accepted; the chapter is created "Not active" pending
 * separate approval and never receives inferred members.
 */
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  classifyAlumniOutcomesError, createAlumniChapter, newIntentId,
  type AlumniCreateChapterInput,
} from '@/lib/api/alumni-outcomes';

const REGION_CODE = /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/;
const EMPTY: AlumniCreateChapterInput = {
  name: '', region_level: 'COUNTRY', region_code: '', international: false,
  purpose_grant_ref: '', cohort_grant_ref: '',
};

export function ChapterCreateForm({ orgId, onCreated }: { orgId: string; onCreated: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<AlumniCreateChapterInput>(EMPTY);
  const intent = useRef<string | null>(null);
  const create = useMutation({
    mutationFn: (input: AlumniCreateChapterInput) => {
      intent.current ??= newIntentId();
      return createAlumniChapter(orgId, intent.current, input);
    },
    onSuccess: () => {
      intent.current = null;
      setForm(EMPTY);
      void qc.invalidateQueries({ queryKey: ['alumni-outcomes', 'chapters', orgId] });
      onCreated();
    },
  });
  const set = <K extends keyof AlumniCreateChapterInput>(k: K, v: AlumniCreateChapterInput[K]) => {
    intent.current = null;
    setForm((f) => ({ ...f, [k]: v }));
  };
  const code = form.region_code.trim().toUpperCase();
  const codeOk = REGION_CODE.test(code) && (form.region_level === 'REGION') === code.includes('-');
  const valid = form.name.trim() && codeOk && form.purpose_grant_ref.trim() && form.cohort_grant_ref.trim();
  const failure = create.error ? classifyAlumniOutcomesError(create.error).kind : null;

  return (
    <Box component="form" aria-label="Propose a regional chapter" noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        create.mutate({
          ...form, name: form.name.trim(), region_code: code,
          purpose_grant_ref: form.purpose_grant_ref.trim(), cohort_grant_ref: form.cohort_grant_ref.trim(),
        });
      }}
      sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
      <TextField size="small" label="Chapter name" required value={form.name}
        inputProps={{ maxLength: 200 }} onChange={(e) => set('name', e.target.value)} />
      <TextField select size="small" label="Location level" value={form.region_level}
        onChange={(e) => set('region_level', e.target.value as 'COUNTRY' | 'REGION')}>
        <MenuItem value="COUNTRY">Country</MenuItem>
        <MenuItem value="REGION">Region (state or province)</MenuItem>
      </TextField>
      <TextField size="small" required label={form.region_level === 'COUNTRY' ? 'Country code (for example KE)' : 'Region code (for example KE-30)'}
        value={form.region_code} onChange={(e) => set('region_code', e.target.value)}
        error={form.region_code !== '' && !codeOk}
        helperText={form.region_code !== '' && !codeOk ? 'Use an ISO 3166 code that matches the level.' : 'Coarse location only; no city or address.'} />
      <FormControlLabel
        control={<Checkbox checked={form.international} onChange={(e) => set('international', e.target.checked)} />}
        label="Outside the school's country" sx={{ minHeight: 40 }} />
      <TextField size="small" required label="Purpose grant reference" value={form.purpose_grant_ref}
        inputProps={{ maxLength: 200 }} onChange={(e) => set('purpose_grant_ref', e.target.value)} />
      <TextField size="small" required label="Cohort grant reference" value={form.cohort_grant_ref}
        inputProps={{ maxLength: 200 }} onChange={(e) => set('cohort_grant_ref', e.target.value)} />
      <Box sx={{ gridColumn: '1 / -1' }}>
        <Button type="submit" variant="contained" disabled={!valid || create.isPending} sx={{ minHeight: 36 }}>
          {create.isPending ? 'Proposing…' : 'Propose chapter'}
        </Button>
      </Box>
      {failure && (
        <Alert severity="error" role="alert" sx={{ gridColumn: '1 / -1' }}>
          {failure === 'OFFLINE'
            ? 'You are offline. Nothing was sent and nothing is saved locally.'
            : failure === 'DENIED'
              ? 'Your role cannot create chapters.'
              : failure === 'DISABLED'
                ? 'Chapter creation is not available in this release.'
                : 'The chapter was not confirmed. Retry; the same request will be replayed.'}
        </Alert>
      )}
    </Box>
  );
}
