/**
 * Alumni geography (staff only; FR-005 / FR-006 / US-49.3).
 * Route: /alumni/outcomes/geography. Coarse regions only, as a text table:
 * no map, no markers for individuals. Suppressed regions are greyed and say
 * so in text; a suppressed or unavailable projection never implies chapter
 * membership. Online only: nothing is cached or saved locally.
 */
import { useState } from 'react';
import type React from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import {
  classifyAlumniOutcomesError, COARSE_GEOGRAPHY_LEVELS, getAlumniGeography,
  type AlumniGeographyProjection,
} from '@/lib/api/alumni-outcomes';
import { ChapterPanel } from './ChapterPanel';
import { CountTable } from './CountTable';
import { PLATFORM_MIN_COHORT } from './CountTable.helpers';
import { OutcomeStateNotice } from './OutcomeStates';
import { formatAsOf, stateForError, useOutcomeScope } from './OutcomeStates.helpers';

type CoarseLevel = (typeof COARSE_GEOGRAPHY_LEVELS)[number];
const LEVEL_LABELS: Record<CoarseLevel, string> = { COUNTRY: 'Country', REGION: 'Region (state or province)' };

export function GeographyTable({ projection }: { projection: AlumniGeographyProjection }) {
  if (projection.as_of === null) {
    return <OutcomeStateNotice state="empty" label="geography" />;
  }
  if (projection.total === null) {
    return (
      <Alert severity="info" role="status" data-testid="geography-suppressed">
        Hidden: fewer than {PLATFORM_MIN_COHORT} consenting people in this selection, so no region is shown.
        No chapter membership is created from it.
      </Alert>
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="body2">
        {projection.total} consenting alumni in this selection. {formatAsOf(projection.as_of)}.
      </Typography>
      <CountTable
        caption={`Alumni by ${projection.level === 'COUNTRY' ? 'country' : 'region'} (coarse, consented)`}
        keyHeader={projection.level === 'COUNTRY' ? 'Country' : 'Region'}
        cells={projection.regions}
        denominator={projection.total}
        greySuppressed
      />
    </Box>
  );
}

export default function GeographyView() {
  const { orgId, isAdmin, isOnline } = useOutcomeScope();
  const [level, setLevel] = useState<CoarseLevel>('COUNTRY');
  const [filterKey, setFilterKey] = useState('');
  // Applied on submit only: each read spends the per-principal report budget.
  const [appliedFilter, setAppliedFilter] = useState('');

  const query = useQuery({
    queryKey: ['alumni-outcomes', 'geography', orgId, level, appliedFilter],
    queryFn: () => getAlumniGeography(orgId as string, level, appliedFilter || undefined),
    enabled: !!orgId && isOnline,
    retry: false,
  });

  let body: JSX.Element;
  if (!orgId) body = <OutcomeStateNotice state="no-scope" label="geography" />;
  else if (!isOnline) body = <OutcomeStateNotice state="offline" label="geography" />;
  else if (query.isPending) body = <OutcomeStateNotice state="loading" label="geography" />;
  else if (query.isError) {
    const err = classifyAlumniOutcomesError(query.error);
    body = err.kind === 'PRECISION_REFUSED' ? (
      <Alert severity="warning" role="alert">
        That location precision is not available. Only country and region counts can be shown.
      </Alert>
    ) : err.kind === 'COHORT_TOO_SMALL' ? (
      <Alert severity="info" role="status">Hidden: fewer than {PLATFORM_MIN_COHORT} people in this selection.</Alert>
    ) : err.kind === 'RATE_LIMITED' ? (
      <Alert severity="warning" role="alert">Too many report requests. Wait a minute and retry.</Alert>
    ) : (
      <OutcomeStateNotice state={stateForError(err)} label="geography" onRetry={() => void query.refetch()} />
    );
  } else body = <GeographyTable projection={query.data} />;

  return (
    <Box component="section" aria-labelledby="geography-heading" sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography id="geography-heading" component="h1" variant="h4" sx={{ fontWeight: 700 }}>Alumni geography</Typography>
        <Typography color="text.secondary">
          Counts by country or region from alumni who consented to share a coarse location. No map of individuals
          is drawn and no person is located.
        </Typography>
      </Box>
      <Paper variant="outlined" component="form" aria-label="Geography filters"
        onSubmit={(e: React.FormEvent) => { e.preventDefault(); setAppliedFilter(filterKey.trim()); }}
        sx={{ p: 2, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TextField select size="small" label="Level" value={level} sx={{ minWidth: 220 }}
          onChange={(e) => setLevel(e.target.value as CoarseLevel)}>
          {COARSE_GEOGRAPHY_LEVELS.map((l) => <MenuItem key={l} value={l}>{LEVEL_LABELS[l]}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Combined filter (optional)" value={filterKey} sx={{ minWidth: 260 }}
          inputProps={{ maxLength: 100 }} onChange={(e) => setFilterKey(e.target.value)}
          helperText="A combined filter is judged by its own size." />
        <Button type="submit" variant="outlined" sx={{ minHeight: 40 }}>Apply filter</Button>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }} aria-live="polite">{body}</Paper>
      {orgId && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <ChapterPanel orgId={orgId} isAdmin={isAdmin} isOnline={isOnline} />
        </Paper>
      )}
    </Box>
  );
}
