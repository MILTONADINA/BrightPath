/**
 * Cohort (class) versions (BP-ACADEMIC-COHORT-001, FR-005). A cohort is drafted
 * inside one published calendar (academic period); a draft becomes current only
 * when published, and that publish supersedes the prior version. The version
 * history is kept and shown.
 */
import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useAcademicYears } from '@/hooks/useAcademicData';
import {
  academicVersionErrorCode,
  academicVersionsApi,
  intentForPayload,
  type CohortBody,
  type CohortVersion,
} from '@/lib/api/academic-versions';
import { cohortFormProblem, type CohortForm } from './cohort-form';

const OFFLINE_TEXT = 'This needs a connection. Nothing is saved on this device.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY_FORM: CohortForm = { calendarVersionId: '', name: '', levelCode: '', capacity: '' };

interface AcademicYearOption {
  id: string;
  name: string;
}

export default function CohortVersionsPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id ?? null;
  const { data: yearData } = useAcademicYears();
  const years = (yearData ?? []) as AcademicYearOption[];
  const [yearId, setYearId] = useState('');
  const [form, setForm] = useState<CohortForm>(EMPTY_FORM);
  const [cohortKey, setCohortKey] = useState('');
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const saveIntent = useRef<{ key: string; id: string } | null>(null);
  const queryClient = useQueryClient();
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const problem = useMemo(() => cohortFormProblem(form), [form]);
  const keyProblem =
    cohortKey !== '' && !UUID.test(cohortKey.trim()) ? 'The cohort key must be a UUID.' : null;

  const periods = useQuery({
    queryKey: ['academic-calendar-versions', organizationId, yearId],
    queryFn: () => academicVersionsApi.listCalendars(organizationId as string, yearId),
    enabled: Boolean(organizationId && yearId),
  });
  const publishedPeriods = (periods.data?.items ?? []).filter((c) => c.status === 'published');

  const history = useQuery({
    queryKey: ['academic-cohort-history', organizationId, historyKey],
    queryFn: () =>
      academicVersionsApi.cohortHistory(historyKey as string, organizationId as string),
    enabled: Boolean(organizationId && historyKey),
  });

  const save = useMutation({
    mutationFn: (body: CohortBody & { cohortKey: string | null }) => {
      const { cohortKey: key, ...payload } = body;
      const intent = intentForPayload(saveIntent, body);
      return key
        ? academicVersionsApi.supersedeCohort(key, { ...payload, intent_id: intent })
        : academicVersionsApi.createCohort({ ...payload, intent_id: intent });
    },
    onSuccess: (version: CohortVersion) => {
      saveIntent.current = null;
      setHistoryKey(version.cohort_key);
      setCohortKey(version.cohort_key);
      setNotice(
        `Draft version ${version.version_no} saved. It is not current until you publish it.`
      );
      void queryClient.invalidateQueries({ queryKey: ['academic-cohort-history'] });
    },
    onError: (error) => setNotice(academicVersionErrorCode(error)),
  });

  const publish = useMutation({
    mutationFn: (version: CohortVersion) =>
      academicVersionsApi.publishCohort(version.cohort_key, version.id, organizationId as string),
    onSuccess: (version: CohortVersion) => {
      setNotice(
        `Version ${version.version_no} is now current. The previous version is kept as history.`
      );
      void queryClient.invalidateQueries({ queryKey: ['academic-cohort-history'] });
    },
    onError: (error) => setNotice(academicVersionErrorCode(error)),
  });

  const submit = () => {
    if (problem || keyProblem) return;
    const body: CohortBody & { cohortKey: string | null } = {
      cohortKey: cohortKey.trim() || null,
      intent_id: '',
      organization_id: organizationId as string,
      calendar_version_id: form.calendarVersionId,
      name: form.name.trim(),
      level_code: form.levelCode.trim(),
      capacity: Number(form.capacity),
    };
    save.mutate(body);
  };

  const versions = history.data?.items ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 2 }}>
      <Typography variant="h4" component="h1">
        Classes and cohorts
      </Typography>
      {offline && <Alert severity="warning">{OFFLINE_TEXT}</Alert>}
      {notice && (
        <Alert severity="info" role="status" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      <Stack spacing={2} component="section" aria-labelledby="cohort-form-heading">
        <Typography variant="h6" component="h2" id="cohort-form-heading">
          {cohortKey.trim() ? 'Draft the next version of this cohort' : 'Create a cohort draft'}
        </Typography>
        <TextField
          select
          label="Academic year"
          value={yearId}
          onChange={(event) => {
            setYearId(event.target.value);
            setForm((f) => ({ ...f, calendarVersionId: '' }));
          }}
          sx={{ maxWidth: 360 }}
        >
          {years.map((year) => (
            <MenuItem key={year.id} value={year.id}>
              {year.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Published calendar (academic period)"
          value={form.calendarVersionId}
          disabled={!yearId}
          helperText={
            yearId && publishedPeriods.length === 0
              ? 'Publish a calendar for this year first.'
              : undefined
          }
          onChange={(event) => setForm((f) => ({ ...f, calendarVersionId: event.target.value }))}
          sx={{ maxWidth: 360 }}
        >
          {publishedPeriods.map((period) => (
            <MenuItem key={period.id} value={period.id}>
              Version {period.version_no}
            </MenuItem>
          ))}
        </TextField>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            label="Cohort name"
            value={form.name}
            onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
            inputProps={{ maxLength: 120 }}
          />
          <TextField
            label="Level code"
            value={form.levelCode}
            onChange={(event) => setForm((f) => ({ ...f, levelCode: event.target.value }))}
            helperText="Letters, digits, _ or -"
          />
          <TextField
            label="Capacity"
            type="number"
            value={form.capacity}
            onChange={(event) => setForm((f) => ({ ...f, capacity: event.target.value }))}
            inputProps={{ min: 1, max: 5000 }}
          />
        </Stack>
        <TextField
          label="Existing cohort key (leave empty to create a new cohort)"
          value={cohortKey}
          onChange={(event) => setCohortKey(event.target.value)}
          error={Boolean(keyProblem)}
          helperText={keyProblem ?? 'Shown after a cohort is created.'}
        />
        <Stack direction="row" spacing={2}>
          <Button
            variant="contained"
            disabled={
              Boolean(problem) || Boolean(keyProblem) || !yearId || offline || save.isPending
            }
            onClick={submit}
          >
            Save draft
          </Button>
          <Button
            variant="outlined"
            disabled={!cohortKey.trim() || offline}
            onClick={() => setHistoryKey(cohortKey.trim())}
          >
            Show history
          </Button>
        </Stack>
        {problem && (
          <Alert severity="warning" role="alert">
            {problem}
          </Alert>
        )}
      </Stack>

      <Box component="section" aria-labelledby="cohort-history-heading">
        <Typography variant="h6" component="h2" id="cohort-history-heading">
          Version history
        </Typography>
        {!historyKey && (
          <Typography color="text.secondary">
            Save a cohort or enter its key to see its versions.
          </Typography>
        )}
        {historyKey && history.isLoading && (
          <CircularProgress size={28} aria-label="Loading cohort versions" />
        )}
        {historyKey && history.isError && (
          <Alert severity="error">
            Could not load history ({academicVersionErrorCode(history.error)}).
          </Alert>
        )}
        {historyKey && history.data && versions.length === 0 && (
          <Typography color="text.secondary">
            No versions found for this cohort in this school.
          </Typography>
        )}
        {versions.length > 0 && (
          <Table size="small" aria-label="Cohort versions">
            <TableHead>
              <TableRow>
                <TableCell>Version</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Level</TableCell>
                <TableCell>Capacity</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {versions.map((version) => (
                <TableRow key={version.id}>
                  <TableCell>{version.version_no}</TableCell>
                  <TableCell>{version.name}</TableCell>
                  <TableCell>{version.level_code}</TableCell>
                  <TableCell>{version.capacity}</TableCell>
                  <TableCell>{version.status}</TableCell>
                  <TableCell align="right">
                    {version.status === 'draft' && (
                      <Button
                        size="small"
                        disabled={offline || publish.isPending}
                        onClick={() => publish.mutate(version)}
                      >
                        Publish version {version.version_no}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Box>
    </Box>
  );
}
