/**
 * Opens one assessment through GET /staff/assessments/:id (the server decides
 * whether the caller is the employee or an in-scope assessor) and renders it
 * with loading, not-found, error and offline states.
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { getAssessment, type WorkLeaveAssessmentView } from '@/lib/api/work-leave/assessments';
import AssessmentRecordView from './AssessmentRecordView';
import { classifyWorkLeaveError, isDeniedKind, type WorkLeaveError } from './workLeaveErrors';
import { InlineError } from './WorkLeaveStatus';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AssessmentLookupProps {
  mode: 'employee' | 'assessor';
  online: boolean;
  initialId?: string;
  onDenied: (error: WorkLeaveError) => void;
}

export default function AssessmentLookup({ mode, online, initialId, onDenied }: AssessmentLookupProps) {
  const [input, setInput] = useState(initialId ?? '');
  const [openId, setOpenId] = useState<string | null>(initialId && UUID.test(initialId) ? initialId : null);
  const [view, setView] = useState<WorkLeaveAssessmentView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<WorkLeaveError | null>(null);

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      setView(await getAssessment(id));
    } catch (err) {
      const classified = classifyWorkLeaveError(err);
      setView(null);
      if (isDeniedKind(classified.kind)) onDenied(classified);
      else setError(classified);
    } finally {
      setLoading(false);
    }
  }, [onDenied]);

  useEffect(() => {
    if (initialId && UUID.test(initialId)) {
      setInput(initialId);
      setOpenId(initialId);
    }
  }, [initialId]);

  useEffect(() => {
    if (openId && online) void load(openId);
  }, [openId, online, load]);

  const open = (event: FormEvent) => {
    event.preventDefault();
    const id = input.trim();
    if (!UUID.test(id)) return;
    if (id === openId) void load(id);
    else setOpenId(id);
  };

  return (
    <Box>
      <Stack component="form" onSubmit={open} direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}
        aria-label="Open an assessment">
        <TextField label="Assessment ID" value={input} onChange={(e) => setInput(e.target.value)} sx={{ flex: 1 }}
          error={input !== '' && !UUID.test(input.trim())} />
        <Button type="submit" variant="outlined" disabled={!UUID.test(input.trim()) || loading || !online} sx={{ minHeight: 48 }}>
          Open assessment
        </Button>
      </Stack>
      {loading && (
        <Box role="status" aria-live="polite" sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 2 }}>
          <CircularProgress size={20} aria-hidden />
          <Typography variant="body2">Loading assessment…</Typography>
        </Box>
      )}
      {error && <InlineError error={error} subject="assessment" />}
      {!loading && !error && !view && (
        <Typography variant="body2" color="text.secondary" data-testid="assessment-none-open">
          {mode === 'employee'
            ? 'Enter the ID of an assessment about you to see its criteria, evidence and ratings.'
            : 'Enter an assessment ID to review its current version and history.'}
        </Typography>
      )}
      {view && (
        <AssessmentRecordView view={view} mode={mode} online={online} onDenied={onDenied}
          onChanged={() => { if (openId) void load(openId); }} />
      )}
    </Box>
  );
}
