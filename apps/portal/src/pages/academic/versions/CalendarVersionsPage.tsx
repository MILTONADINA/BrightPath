/**
 * School calendar versions (BP-ACADEMIC-CALENDAR-001; feature 31 FR-003,
 * FR-004). The administrator drafts an academic year's terms as one version,
 * sees every draft error at once, and deliberately publishes the draft, which
 * supersedes the published version it reviewed. Prior versions stay readable
 * with their terms. Online-only: nothing is queued.
 *
 * Calls (backend/openapi.json): GET /academic/calendars?academic_year_id,
 * POST /academic/calendars, GET /academic/calendars/:id/validation and
 * POST /academic/calendars/:id/publish.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  academicFailure,
  draftCalendar,
  fetchCalendarValidation,
  fetchCalendarVersions,
  newAcademicIntentId,
  publishCalendar,
  type CalendarVersion,
} from '@/lib/api/academic-versions';
import {
  AcademicEmpty,
  AcademicFailureNotice,
  AcademicLoading,
  AcademicOfflineBanner,
  DraftErrorList,
} from './AcademicVersionStates';
import { parseTerms, useOnline } from './academic-version-helpers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<CalendarVersion['status'], string> = {
  draft: 'Draft',
  published: 'Published (in force)',
  superseded: 'Superseded (history)',
};

export default function CalendarVersionsPage() {
  const online = useOnline();
  const queryClient = useQueryClient();
  const [yearInput, setYearInput] = useState('');
  const [yearId, setYearId] = useState('');
  const [termsText, setTermsText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<CalendarVersion | null>(null);
  // One intent per open action: a retry after a lost answer reuses it.
  const [draftIntent, setDraftIntent] = useState(newAcademicIntentId);
  const [publishIntent, setPublishIntent] = useState(newAcademicIntentId);

  const versions = useQuery({
    queryKey: ['academic-calendar-versions', yearId],
    enabled: UUID.test(yearId) && online,
    queryFn: () => fetchCalendarVersions(yearId),
    retry: false,
  });
  const rows = versions.data?.data ?? [];
  const published = rows.find((v) => v.status === 'published') ?? null;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['academic-calendar-versions', yearId] });

  const draft = useMutation({
    mutationFn: draftCalendar,
    onSuccess: (row) => {
      setDraftIntent(newAcademicIntentId());
      setTermsText('');
      setMessage(`Draft saved as version ${row.version_no}. Nothing is in force until you publish it.`);
      void refresh();
    },
  });

  const publish = useMutation({
    mutationFn: async (version: CalendarVersion) => {
      const check = await fetchCalendarValidation(version.id);
      if (check.errors.length > 0) return { version, errors: check.errors, published: null };
      const row = await publishCalendar(version.id, {
        intent_id: publishIntent,
        ...(published ? { supersedes_version_id: published.id } : {}),
      });
      return { version, errors: [], published: row };
    },
    onSuccess: (result) => {
      if (result.published) {
        setPublishIntent(newAcademicIntentId());
        setConfirm(null);
        setMessage(`Version ${result.published.version_no} published. The previous version is kept as history.`);
        void refresh();
      }
    },
  });

  const submitYear = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    setYearId(yearInput.trim());
  };

  const submitDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setMessage(null);
    const terms = parseTerms(termsText);
    if (!terms) return setFormError('Enter one term per line as Label, YYYY-MM-DD, YYYY-MM-DD.');
    draft.mutate({ intent_id: draftIntent, academic_year_id: yearId, terms });
  };

  const publishErrors = publish.data && !publish.data.published ? publish.data.errors : [];
  return (
    <Box component="main" aria-labelledby="calendar-versions-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="calendar-versions-title" variant="h4" component="h1" gutterBottom>
        School calendar versions
      </Typography>
      <AcademicOfflineBanner online={online} />
      <Box component="form" noValidate onSubmit={submitYear} aria-label="Choose academic year" sx={{ mb: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ maxWidth: 640 }}>
          <TextField
            label="Academic year (UUID)"
            value={yearInput}
            onChange={(e) => setYearInput(e.target.value)}
            error={yearInput !== '' && !UUID.test(yearInput.trim())}
            fullWidth
          />
          <Button type="submit" variant="outlined" disabled={!online || !UUID.test(yearInput.trim())}>
            Show versions
          </Button>
        </Stack>
      </Box>
      {message && (
        <Alert severity="success" role="status" sx={{ mb: 2 }} onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}
      {versions.isLoading && <AcademicLoading label="Loading calendar versions" />}
      {versions.isError && <AcademicFailureNotice failure={academicFailure(versions.error)} />}
      {versions.isSuccess && rows.length === 0 && <AcademicEmpty>No calendar versions for this year yet.</AcademicEmpty>}
      {rows.length > 0 && (
        <Stack component="ol" aria-label="Calendar versions" spacing={2} sx={{ pl: 0, listStyle: 'none' }}>
          {rows.map((v) => (
            <Box component="li" key={v.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
              <Typography component="h2" variant="h6">
                Version {v.version_no}: {STATUS[v.status]}
              </Typography>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                Version id: <Box component="code" data-testid={`calendar-version-id-${v.version_no}`}>{v.id}</Box>
              </Typography>
              <Box component="ul" sx={{ mt: 1 }}>
                {v.terms.map((t) => (
                  <li key={t.term_no}>
                    Term {t.term_no} {t.label}: {t.starts_on} to {t.ends_on}
                  </li>
                ))}
              </Box>
              {v.status === 'draft' && (
                <Button
                  variant="contained"
                  disabled={!online}
                  onClick={() => {
                    publish.reset();
                    setConfirm(v);
                  }}
                >
                  Publish version {v.version_no}
                </Button>
              )}
            </Box>
          ))}
        </Stack>
      )}
      {versions.isSuccess && (
        <Box component="form" noValidate onSubmit={submitDraft} aria-labelledby="draft-calendar-title" sx={{ mt: 3 }}>
          <Typography id="draft-calendar-title" component="h2" variant="h6" gutterBottom>
            Draft a new version
          </Typography>
          <Stack spacing={2} sx={{ maxWidth: 640 }}>
            <TextField
              label="Terms, one per line as Label, YYYY-MM-DD, YYYY-MM-DD"
              value={termsText}
              onChange={(e) => setTermsText(e.target.value)}
              multiline
              minRows={3}
            />
            {formError && (
              <Alert severity="error" role="alert">
                {formError}
              </Alert>
            )}
            {draft.isError && <AcademicFailureNotice failure={academicFailure(draft.error)} />}
            <Button type="submit" variant="contained" disabled={!online || draft.isPending}>
              {draft.isPending ? 'Saving…' : 'Save draft'}
            </Button>
          </Stack>
        </Box>
      )}
      <Dialog open={confirm !== null} onClose={() => setConfirm(null)} aria-labelledby="publish-calendar-title">
        <DialogTitle id="publish-calendar-title">Publish calendar version {confirm?.version_no}?</DialogTitle>
        <DialogContent>
          <Typography>
            {published
              ? `It replaces version ${published.version_no}, which stays readable as history.`
              : 'It becomes the calendar in force for this academic year.'}
          </Typography>
          <DraftErrorList errors={publishErrors} label="Draft errors" />
          {publish.isError && <AcademicFailureNotice failure={academicFailure(publish.error)} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!online || publish.isPending}
            onClick={() => confirm && publish.mutate(confirm)}
          >
            {publish.isPending ? 'Publishing…' : 'Publish'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
