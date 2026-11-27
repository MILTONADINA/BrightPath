/**
 * "Drafts & publishing" tab (feature 89). Start a school-local draft for an academic
 * period, or reopen one by its link (`?draft=<id>`), then edit, validate and publish
 * it in the draft editor. Drafting is online-only (feature 89 offline boundary).
 *
 * The backend has no "list my drafts" read yet, so an existing draft is reopened from
 * its link; nothing about drafts is stored in the browser.
 */
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import {
  describeTimetableDraftError,
  useCreateTimetableDraft,
  useTimetableDraftPeriods,
} from '@/hooks/useTimetableDraft';
import { TimetableDraftEditor } from './TimetableDraftEditor';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const DRAFT_PARAM = 'draft';

export function TimetableDraftTab() {
  const [params, setParams] = useSearchParams();
  const rawDraftId = params.get(DRAFT_PARAM);
  const draftId = rawDraftId && UUID.test(rawDraftId) ? rawDraftId : null;
  const periodsQuery = useTimetableDraftPeriods();
  const createMutation = useCreateTimetableDraft();
  const [periodId, setPeriodId] = useState('');
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const periods = periodsQuery.data ?? [];

  const openDraft = (id: string | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id) next.set(DRAFT_PARAM, id);
        else next.delete(DRAFT_PARAM);
        return next;
      },
      { replace: false },
    );
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!periodId) return setProblem('Choose the academic period this timetable is for.');
    if (!name.trim()) return setProblem('Give the draft a name, for example "Term 1 timetable".');
    setProblem(null);
    try {
      const draft = await createMutation.mutateAsync({ period_id: periodId, name });
      setName('');
      openDraft(draft.id);
    } catch {
      // The mutation error is rendered below.
    }
  };

  if (draftId) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box>
          <Button variant="text" onClick={() => openDraft(null)} sx={{ minHeight: 32 }}>
            Back to drafts
          </Button>
        </Box>
        <TimetableDraftEditor draftId={draftId} periods={periods} onClose={() => openDraft(null)} />
      </Box>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography component="h2" variant="h6" sx={{ fontWeight: 600 }}>Drafts &amp; publishing</Typography>
      <Typography variant="body2" color="text.secondary">
        A draft is a separate version. Editing it never changes the timetable students and staff see; only a
        deliberate, validated publish does. Drafting needs a connection.
      </Typography>
      {rawDraftId && !draftId && <Alert severity="warning">That draft link is not valid. Start a new draft or check the link.</Alert>}
      <Box component="form" aria-label="Start a new draft" onSubmit={(e) => void create(e)} noValidate
        sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr auto' }, alignItems: 'start' }}>
        <TextField select label="Academic period" value={periodId} required
          disabled={periodsQuery.isLoading || createMutation.isPending}
          helperText={periodsQuery.isError ? 'Periods could not be loaded. Reload to try again.' : undefined}
          error={periodsQuery.isError}
          onChange={(e) => setPeriodId(e.target.value)}>
          {periods.map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.start_date && p.end_date ? `${p.name} (${p.start_date.slice(0, 10)} to ${p.end_date.slice(0, 10)})` : p.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField label="Draft name" value={name} required disabled={createMutation.isPending}
          slotProps={{ htmlInput: { maxLength: 255 } }}
          onChange={(e) => setName(e.target.value)} />
        <Button type="submit" variant="contained" startIcon={<AddIcon aria-hidden />} disabled={createMutation.isPending}
          sx={{ minHeight: 40, mt: { md: 1 } }}>
          {createMutation.isPending ? 'Creating…' : 'Start draft'}
        </Button>
      </Box>
      {problem && <Alert severity="error" role="alert">{problem}</Alert>}
      {createMutation.error && (
        <Alert severity="error" role="alert">{describeTimetableDraftError(createMutation.error, 'create')}</Alert>
      )}
    </Paper>
  );
}

export default TimetableDraftTab;
