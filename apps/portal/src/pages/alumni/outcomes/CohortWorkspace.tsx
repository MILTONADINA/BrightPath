/** FR-003: freeze a cohort, and pick a frozen one from the school's paged list. */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { classifyAlumniOutcomesError } from '@/lib/api/alumni-outcomes';
import {
  freezeAlumniCohort,
  listAlumniCohorts,
  type AlumniCohortOption,
  type AlumniFreezeCohortInput,
} from '@/lib/api/alumni-outcome-lists';
import { useContentIntent } from '@/pages/alumni/outcomes-receipts/useContentIntent';

const TEXT_FIELDS = [
  ['period_start', 'Period start', 'date'],
  ['period_end', 'Period end', 'date'],
  ['graduation_year_from', 'Graduated from year', 'number'],
  ['graduation_year_to', 'Graduated to year', 'number'],
  ['provenance_ref', 'Provenance record reference', 'text'],
  ['selection_bias_note', 'Selection-bias limits', 'text'],
] as const;
type Field = (typeof TEXT_FIELDS)[number][0];
const EMPTY = Object.fromEntries(TEXT_FIELDS.map(([key]) => [key, ''])) as Record<Field, string>;

const label = (c: AlumniCohortOption) =>
  `${c.purpose === 'RESEARCH' ? 'Research' : 'Regulatory'}: graduates ${c.graduation_year_from} to ${c.graduation_year_to}, ${c.period_start} to ${c.period_end}`;

export function CohortWorkspace({
  orgId,
  cohortId,
  onPick,
}: {
  orgId: string;
  cohortId: string;
  onPick: (id: string) => void;
}) {
  const [purpose, setPurpose] = useState<AlumniFreezeCohortInput['purpose']>('RESEARCH');
  const [fields, setFields] = useState(EMPTY);
  const key = ['alumni-outcomes', 'cohorts', orgId] as const;
  const cohorts = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => listAlumniCohorts(orgId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const freeze = useContentIntent<{ org: string; input: AlumniFreezeCohortInput }>(
    'cohort-freeze',
    async (v, intent) => onPick((await freezeAlumniCohort(v.org, intent, v.input)).id),
    key,
  );
  const options = cohorts.data?.pages.flatMap((page) => page.data ?? []) ?? [];
  const complete = TEXT_FIELDS.every(([name]) => fields[name].trim() !== '');
  const submit = () =>
    freeze.mutate({
      org: orgId,
      input: {
        purpose,
        period_start: fields.period_start,
        period_end: fields.period_end,
        graduation_year_from: Number(fields.graduation_year_from),
        graduation_year_to: Number(fields.graduation_year_to),
        provenance_ref: fields.provenance_ref.trim(),
        selection_bias_note: fields.selection_bias_note.trim(),
      },
    });

  return (
    <Paper variant="outlined" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {cohorts.isError && <Alert severity="error">The frozen cohorts could not be loaded.</Alert>}
      <TextField
        select
        size="small"
        label="Frozen cohort"
        value={options.some((c) => c.id === cohortId) ? cohortId : ''}
        onChange={(e) => onPick(e.target.value)}
      >
        {options.map((c) => (
          <MenuItem key={c.id} value={c.id}>
            {label(c)}
          </MenuItem>
        ))}
      </TextField>
      {cohorts.hasNextPage && (
        <Button onClick={() => void cohorts.fetchNextPage()}>More cohorts</Button>
      )}
      <Box
        component="form"
        aria-label="Freeze a cohort"
        onSubmit={(e) => {
          e.preventDefault();
          if (complete) submit();
        }}
        sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}
      >
        <Typography component="h2" variant="subtitle1" sx={{ gridColumn: '1 / -1' }}>
          Freeze a new cohort
        </Typography>
        <TextField
          select
          size="small"
          label="Purpose"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value as AlumniFreezeCohortInput['purpose'])}
        >
          <MenuItem value="RESEARCH">Research</MenuItem>
          <MenuItem value="REGULATORY">Regulatory</MenuItem>
        </TextField>
        {TEXT_FIELDS.map(([name, title, type]) => (
          <TextField
            key={name}
            size="small"
            required
            label={title}
            type={type}
            value={fields[name]}
            slotProps={type === 'date' ? { inputLabel: { shrink: true } } : undefined}
            onChange={(e) => setFields((f) => ({ ...f, [name]: e.target.value }))}
          />
        ))}
        <Box sx={{ gridColumn: '1 / -1' }}>
          <Button type="submit" variant="contained" disabled={!complete || freeze.isPending}>
            Freeze cohort
          </Button>
        </Box>
        {freeze.error && (
          <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>
            {classifyAlumniOutcomesError(freeze.error).kind === 'DENIED'
              ? 'You do not hold the grant to freeze cohorts.'
              : 'The cohort was not confirmed. Retry; the same request will be replayed.'}
          </Alert>
        )}
      </Box>
    </Paper>
  );
}
