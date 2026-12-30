/**
 * Employment outcomes report (staff only; FR-003 / FR-004 / US-49.2).
 * Route: /alumni/outcomes/employment. The report is read for one frozen
 * cohort id (there is no cohort-list endpoint yet; the id may arrive as
 * ?cohort=<uuid>). Online only: nothing is cached or saved locally.
 */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { classifyAlumniOutcomesError, getAlumniEmploymentReport } from '@/lib/api/alumni-outcomes';
import { EmploymentReportBody } from './EmploymentReportBody';
import { PLATFORM_MIN_COHORT } from './CountTable.helpers';
import { OutcomeStateNotice } from './OutcomeStates';
import { stateForError, useOutcomeScope } from './OutcomeStates.helpers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EmploymentOutcomesReport() {
  const { orgId, isOnline } = useOutcomeScope();
  const [params, setParams] = useSearchParams();
  const initial = params.get('cohort') ?? '';
  const [draft, setDraft] = useState(initial);
  const [cohortId, setCohortId] = useState(UUID.test(initial) ? initial : '');

  const query = useQuery({
    queryKey: ['alumni-outcomes', 'employment', orgId, cohortId],
    queryFn: () => getAlumniEmploymentReport(orgId as string, cohortId),
    enabled: !!orgId && !!cohortId && isOnline,
    retry: false,
  });

  const submit = () => {
    const id = draft.trim();
    if (!UUID.test(id)) return;
    setCohortId(id);
    setParams({ cohort: id }, { replace: true });
  };

  let body: JSX.Element;
  if (!orgId) body = <OutcomeStateNotice state="no-scope" label="the report" />;
  else if (!isOnline) body = <OutcomeStateNotice state="offline" label="the report" />;
  else if (!cohortId) body = <OutcomeStateNotice state="empty" label="the report" />;
  else if (query.isPending) body = <OutcomeStateNotice state="loading" label="the employment report" />;
  else if (query.isError) {
    const err = classifyAlumniOutcomesError(query.error);
    body = err.kind === 'NOT_FOUND' ? (
      <Alert severity="warning" role="alert">No frozen cohort with that id exists in your school.</Alert>
    ) : err.kind === 'COHORT_TOO_SMALL' ? (
      <Alert severity="info" role="status">Hidden: this cohort has fewer than {PLATFORM_MIN_COHORT} people, so no figure is shown.</Alert>
    ) : err.kind === 'CONFLICT' ? (
      <Alert severity="warning" role="alert">
        The cohort's membership changed after it was frozen, so the report is withheld. Freeze a new cohort.
      </Alert>
    ) : err.kind === 'DENOMINATOR_REJECTED' ? (
      <Alert severity="warning" role="alert">
        The observations do not fit the approved denominator, so no figure is published.
      </Alert>
    ) : err.kind === 'RATE_LIMITED' ? (
      <Alert severity="warning" role="alert">Too many report requests. Wait a minute and retry.</Alert>
    ) : (
      <OutcomeStateNotice state={stateForError(err)} label="the report" onRetry={() => void query.refetch()} />
    );
  } else body = <EmploymentReportBody report={query.data} />;

  return (
    <Box component="section" aria-labelledby="employment-heading" sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography id="employment-heading" component="h1" variant="h4" sx={{ fontWeight: 700 }}>Employment outcomes</Typography>
        <Typography color="text.secondary">
          One approved research or regulatory cohort. Nonrespondents stay in the denominator and are shown separately.
        </Typography>
      </Box>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box component="form" aria-label="Choose a cohort" sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}
          onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <TextField size="small" label="Frozen cohort id" value={draft} onChange={(e) => setDraft(e.target.value)}
            error={draft.trim() !== '' && !UUID.test(draft.trim())}
            helperText={draft.trim() !== '' && !UUID.test(draft.trim()) ? 'Enter the cohort id (a UUID).' : ' '}
            sx={{ minWidth: 320 }} />
          <Button type="submit" variant="contained" disabled={!UUID.test(draft.trim())} sx={{ minHeight: 40 }}>
            Show report
          </Button>
        </Box>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }} aria-live="polite">{body}</Paper>
    </Box>
  );
}
