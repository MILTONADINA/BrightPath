/**
 * Academic calendar versions (BP-ACADEMIC-CALENDAR-001, FR-003/FR-004).
 * Drafts are saved and checked by the server; publication is a separate,
 * deliberate action on one draft. The published calendar is never edited here.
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
  type CalendarTerm,
  type CalendarVersion,
} from '@/lib/api/academic-versions';
import { calendarTermsProblem, type TermDraft } from './calendar-terms';

const OFFLINE_TEXT = 'This needs a connection. Nothing is saved on this device.';
const EMPTY_TERM: TermDraft = { label: '', starts_on: '', ends_on: '' };

interface AcademicYearOption {
  id: string;
  name: string;
}

export default function CalendarVersionsPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id ?? null;
  const { data: yearData } = useAcademicYears();
  const years = (yearData ?? []) as AcademicYearOption[];
  const [yearId, setYearId] = useState('');
  const [terms, setTerms] = useState<TermDraft[]>([EMPTY_TERM]);
  const [notice, setNotice] = useState<string | null>(null);
  const draftIntent = useRef<{ key: string; id: string } | null>(null);
  const publishIntent = useRef<{ key: string; id: string } | null>(null);
  const queryClient = useQueryClient();

  const problem = useMemo(() => calendarTermsProblem(terms), [terms]);
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;

  const versions = useQuery({
    queryKey: ['academic-calendar-versions', organizationId, yearId],
    queryFn: () => academicVersionsApi.listCalendars(organizationId as string, yearId),
    enabled: Boolean(organizationId && yearId),
  });

  const save = useMutation({
    mutationFn: (payload: { academic_year_id: string; terms: CalendarTerm[] }) =>
      academicVersionsApi.createCalendarDraft({
        intent_id: intentForPayload(draftIntent, payload),
        organization_id: organizationId as string,
        ...payload,
      }),
    onSuccess: (version: CalendarVersion) => {
      draftIntent.current = null;
      setNotice(`Draft version ${version.version_no} saved. Nothing is published yet.`);
      void queryClient.invalidateQueries({ queryKey: ['academic-calendar-versions'] });
    },
    onError: (error) => setNotice(academicVersionErrorCode(error)),
  });

  const publish = useMutation({
    mutationFn: (versionId: string) =>
      academicVersionsApi.publishCalendar(versionId, {
        intent_id: intentForPayload(publishIntent, { version_id: versionId }),
        organization_id: organizationId as string,
      }),
    onSuccess: (version: CalendarVersion) => {
      publishIntent.current = null;
      setNotice(`Version ${version.version_no} is published. The previous calendar is superseded.`);
      void queryClient.invalidateQueries({ queryKey: ['academic-calendar-versions'] });
    },
    onError: (error) => setNotice(academicVersionErrorCode(error)),
  });

  const updateTerm = (index: number, patch: Partial<TermDraft>) =>
    setTerms((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const submitDraft = () => {
    if (problem) return;
    save.mutate({
      academic_year_id: yearId,
      terms: terms.map((term, index) => ({
        term_no: index + 1,
        label: term.label.trim(),
        starts_on: term.starts_on,
        ends_on: term.ends_on,
      })),
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 2 }}>
      <Typography variant="h4" component="h1">
        Academic calendar
      </Typography>
      {offline && <Alert severity="warning">{OFFLINE_TEXT}</Alert>}
      {notice && (
        <Alert severity="info" role="status" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      <Stack spacing={2} component="section" aria-labelledby="calendar-draft-heading">
        <Typography variant="h6" component="h2" id="calendar-draft-heading">
          Draft a calendar
        </Typography>
        <TextField
          select
          label="Academic year"
          value={yearId}
          onChange={(event) => setYearId(event.target.value)}
          sx={{ maxWidth: 360 }}
        >
          {years.map((year) => (
            <MenuItem key={year.id} value={year.id}>
              {year.name}
            </MenuItem>
          ))}
        </TextField>
        {terms.map((term, index) => (
          <Stack key={index} direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              label={`Term ${index + 1} label`}
              value={term.label}
              onChange={(event) => updateTerm(index, { label: event.target.value })}
              inputProps={{ maxLength: 120 }}
            />
            <TextField
              label="Starts on"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={term.starts_on}
              onChange={(event) => updateTerm(index, { starts_on: event.target.value })}
            />
            <TextField
              label="Ends on"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={term.ends_on}
              onChange={(event) => updateTerm(index, { ends_on: event.target.value })}
            />
            <Button
              variant="text"
              disabled={terms.length === 1}
              onClick={() => setTerms((rows) => rows.filter((_, i) => i !== index))}
            >
              Remove term {index + 1}
            </Button>
          </Stack>
        ))}
        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            disabled={terms.length >= 20}
            onClick={() => setTerms((rows) => [...rows, EMPTY_TERM])}
          >
            Add term
          </Button>
          <Button
            variant="contained"
            disabled={Boolean(problem) || !yearId || offline || save.isPending}
            onClick={submitDraft}
          >
            Save draft
          </Button>
        </Stack>
        {problem && (
          <Alert severity="warning" role="alert">
            {problem}
          </Alert>
        )}
      </Stack>

      <Box component="section" aria-labelledby="calendar-versions-heading">
        <Typography variant="h6" component="h2" id="calendar-versions-heading">
          Calendar versions
        </Typography>
        {!yearId && (
          <Typography color="text.secondary">
            Choose an academic year to see its calendar versions.
          </Typography>
        )}
        {yearId && versions.isLoading && (
          <CircularProgress size={28} aria-label="Loading calendar versions" />
        )}
        {yearId && versions.isError && (
          <Alert severity="error">
            Could not load versions ({academicVersionErrorCode(versions.error)}).
          </Alert>
        )}
        {yearId && versions.data && versions.data.items.length === 0 && (
          <Typography color="text.secondary">No calendar versions for this year yet.</Typography>
        )}
        {versions.data && versions.data.items.length > 0 && (
          <Table size="small" aria-label="Calendar versions">
            <TableHead>
              <TableRow>
                <TableCell>Version</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Terms</TableCell>
                <TableCell>Published</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {versions.data.items.map((version) => (
                <TableRow key={version.id}>
                  <TableCell>{version.version_no}</TableCell>
                  <TableCell>{version.status}</TableCell>
                  <TableCell>{version.terms.length}</TableCell>
                  <TableCell>
                    {version.published_at ? version.published_at.slice(0, 10) : '—'}
                  </TableCell>
                  <TableCell align="right">
                    {version.status === 'draft' && (
                      <Button
                        size="small"
                        disabled={version.terms.length === 0 || offline || publish.isPending}
                        onClick={() => publish.mutate(version.id)}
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
