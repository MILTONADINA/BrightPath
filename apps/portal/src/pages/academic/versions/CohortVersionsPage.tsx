/**
 * Class/cohort versions (BP-ACADEMIC-COHORT-001; feature 31 FR-005). The
 * administrator publishes a cohort in exactly one published calendar version
 * (its academic period), at an active grade level of this school and with a
 * capacity. The server refuses an unpublished period, an unknown level or a
 * sibling school's period; this screen shows its answer and never guesses.
 * Online-only: nothing is queued.
 *
 * Calls (backend/openapi.json): GET /academic/cohorts, POST /academic/cohorts and
 * GET /academic/calendar-years (the published calendars to choose from).
 *
 * The enrolment acts (BP-ENROLMENT-CREATE-001, FR-048) and the cohort-to-section
 * links (feature 96 FR-013.b) are their own sections.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { academicFailure, fetchCohorts, newAcademicIntentId, publishCohort } from '@/lib/api/academic-versions';
import {
  AcademicEmpty,
  AcademicFailureNotice,
  AcademicLoading,
  AcademicOfflineBanner,
} from './AcademicVersionStates';
import { useOnline } from './academic-version-helpers';
import { useCalendarChoices } from './academic-choice-hooks';
import { ServerChoiceField } from './ServerChoiceField';
import { CohortSupersedeAction } from './AcademicTransitionActions';
import { CohortEnrolSection } from '../enrolment/CohortEnrolSection';
import { CohortLinkSection } from '../enrolment/CohortLinkSection';

const LEVEL_CODE = /^[A-Za-z0-9_-]{1,32}$/;

export default function CohortVersionsPage() {
  const online = useOnline();
  const queryClient = useQueryClient();
  const [calendarVersionId, setCalendarVersionId] = useState('');
  const [name, setName] = useState('');
  const [levelCode, setLevelCode] = useState('');
  const [capacity, setCapacity] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [intentId, setIntentId] = useState(newAcademicIntentId);

  const cohorts = useQuery({
    queryKey: ['academic-cohorts'],
    enabled: online,
    queryFn: () => fetchCohorts(),
    retry: false,
  });

  const calendars = useCalendarChoices(online);

  const publish = useMutation({
    mutationFn: publishCohort,
    onSuccess: (row) => {
      setIntentId(newAcademicIntentId());
      setName('');
      setMessage(`Cohort ${row.name} published as version ${row.version_no}.`);
      void queryClient.invalidateQueries({ queryKey: ['academic-cohorts'] });
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setMessage(null);
    const seats = Number(capacity);
    if (!calendarVersionId) return setFormError('Choose the published calendar version.');
    if (!name.trim() || name.trim().length > 120) return setFormError('Enter a cohort name of up to 120 characters.');
    if (!LEVEL_CODE.test(levelCode.trim())) return setFormError('Enter the grade level code (letters, digits, _ or -).');
    if (!Number.isInteger(seats) || seats < 1 || seats > 5000) return setFormError('Enter a capacity from 1 to 5000.');
    publish.mutate({
      intent_id: intentId,
      calendar_version_id: calendarVersionId,
      name: name.trim(),
      level_code: levelCode.trim(),
      capacity: seats,
    });
  };

  const rows = cohorts.data?.data ?? [];
  return (
    <Box component="main" aria-labelledby="cohort-versions-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="cohort-versions-title" variant="h4" component="h1" gutterBottom>
        Classes and cohorts
      </Typography>
      <AcademicOfflineBanner online={online} />
      {message && (
        <Alert severity="success" role="status" sx={{ mb: 2 }} onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}
      {cohorts.isLoading && <AcademicLoading label="Loading cohorts" />}
      {cohorts.isError && <AcademicFailureNotice failure={academicFailure(cohorts.error)} />}
      {cohorts.isSuccess && rows.length === 0 && <AcademicEmpty>No published cohorts yet.</AcademicEmpty>}
      {rows.length > 0 && (
        <Table aria-label="Published cohorts" size="small" sx={{ mb: 3 }}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">Name</TableCell>
              <TableCell scope="col">Level</TableCell>
              <TableCell scope="col">Capacity</TableCell>
              <TableCell scope="col">Version</TableCell>
              <TableCell scope="col">Cohort version id</TableCell>
              <TableCell scope="col">Version actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{c.name}</TableCell>
                <TableCell>{c.level_code}</TableCell>
                <TableCell>{c.capacity}</TableCell>
                <TableCell>{c.version_no}</TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>
                  <Box component="code">{c.id}</Box>
                </TableCell>
                <TableCell>{c.status === 'published' && <CohortSupersedeAction row={c} online={online} calendars={calendars} />}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {cohorts.data?.meta.hasMore && (
        <Typography variant="body2" role="status" sx={{ mb: 2 }}>
          Showing the first {rows.length} cohorts.
        </Typography>
      )}
      <Box component="form" noValidate onSubmit={submit} aria-labelledby="publish-cohort-title">
        <Typography id="publish-cohort-title" component="h2" variant="h6" gutterBottom>
          Publish a cohort
        </Typography>
        <Stack spacing={2} sx={{ maxWidth: 560 }}>
          <ServerChoiceField
            label="Published calendar version"
            value={calendarVersionId}
            onChange={setCalendarVersionId}
            list={calendars}
            emptyText="No published calendar yet. Publish one under School calendar versions."
          />
          <TextField label="Cohort name" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="Grade level code" value={levelCode} onChange={(e) => setLevelCode(e.target.value)} />
          <TextField
            label="Capacity"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            inputProps={{ inputMode: 'numeric' }}
          />
          {formError && (
            <Alert severity="error" role="alert">
              {formError}
            </Alert>
          )}
          {publish.isError && <AcademicFailureNotice failure={academicFailure(publish.error)} />}
          <Button type="submit" variant="contained" disabled={!online || publish.isPending}>
            {publish.isPending ? 'Publishing…' : 'Publish cohort'}
          </Button>
        </Stack>
      </Box>
      <CohortLinkSection online={online} />
      <CohortEnrolSection cohorts={rows} online={online} />
    </Box>
  );
}
