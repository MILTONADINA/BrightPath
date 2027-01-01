import { useCallback, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  fetchResearchReviewState,
  recordResearchReviewReceipt,
  type ResearchReviewState,
} from '@/lib/api/university/research-examination';
import { useExaminationSubmit } from './useExaminationSubmit';
import { toExaminationFailure, type ExaminationFailure } from './examination-errors';
import { formatInstantUtc, isExplicitInstant, isUuid } from './examination-form';
import { ActChoiceField } from './ActChoiceField';
import { fetchActRecords } from '@/lib/api/university/research-acts';
import { ExaminationFailureAlert, ExaminationStatusChip } from './ExaminationFeedback';
import { reviewStateLabel } from './ReviewReceiptsPanel.helpers';

interface Props {
  school: string;
  projectId: string;
  online: boolean;
  appointmentId: string;
  onAppointmentIdChange: (value: string) => void;
}

interface Body {
  due_at: string;
  receipt_received: boolean;
  viva_recorded: boolean;
}

/** FR-013 / US-77.6: durable review receipts with due dates and pending states. */
export function ReviewReceiptsPanel({ school, projectId, online, appointmentId, onAppointmentIdChange }: Props) {
  const [state, setState] = useState<ResearchReviewState | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailure, setLoadFailure] = useState<ExaminationFailure | null>(null);
  const [dueAt, setDueAt] = useState('');
  const [receiptReceived, setReceiptReceived] = useState(false);
  const [vivaRecorded, setVivaRecorded] = useState(false);
  const validAppointment = isUuid(appointmentId);

  const load = useCallback(async () => {
    if (!isUuid(appointmentId)) return;
    setLoading(true);
    setLoadFailure(null);
    try {
      setState(await fetchResearchReviewState(projectId, appointmentId.trim()));
    } catch (error: unknown) {
      setState(null);
      setLoadFailure(toExaminationFailure(error));
    } finally {
      setLoading(false);
    }
  }, [projectId, appointmentId]);

  useEffect(() => {
    setState(null);
    if (online) void load();
  }, [load, online]);

  const send = useCallback(
    async (intentId: string, body: Body) => {
      const next = await recordResearchReviewReceipt(projectId, appointmentId.trim(), { intent_id: intentId, ...body });
      setState(next);
      return next;
    },
    [projectId, appointmentId],
  );
  const mutation = useExaminationSubmit<Body, ResearchReviewState>(send);
  const validDue = isExplicitInstant(dueAt);
  const canSubmit = online && validAppointment && validDue && !mutation.submitting && !mutation.locked;

  const label = state ? reviewStateLabel(state) : null;

  return (
    <Box component="section" aria-labelledby="review-receipts-heading">
      <Typography id="review-receipts-heading" variant="h6" component="h2" gutterBottom>
        Review receipts and deadlines
      </Typography>
      <Box sx={{ maxWidth: 520 }}>
        <ActChoiceField
          label="Examiner appointment"
          noun="appointments"
          empty="No examiner is appointed to this project."
          listKey={[school, projectId, 'appointment']}
          fetchPage={(cursor) => fetchActRecords(school, projectId, 'appointment', cursor)}
          value={appointmentId}
          onPick={onAppointmentIdChange}
          disabled={mutation.locked}
        />
      </Box>

      {!validAppointment && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          No examiner appointment selected. Appoint an examiner or pick an appointment to see its review state.
        </Typography>
      )}
      {loading && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }} role="status">
          <CircularProgress size={20} aria-hidden />
          <Typography variant="body2">Loading review state…</Typography>
        </Box>
      )}
      <ExaminationFailureAlert failure={loadFailure} onRetry={() => void load()} retryDisabled={!online} />

      {state && label && (
        <Box sx={{ mt: 2 }} aria-live="polite">
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <ExaminationStatusChip tone={label.tone} label={label.label} />
            {state.overdue && <ExaminationStatusChip tone="attention" label="Overdue: deadline passed without completion" />}
          </Stack>
          <Typography variant="body2" sx={{ mt: 1 }}>
            Due {formatInstantUtc(state.due_at)}. Examiner reference {state.examiner.examinerRef}.
          </Typography>
        </Box>
      )}

      <Stack spacing={1} sx={{ maxWidth: 520, mt: 3 }}>
        <Typography variant="subtitle2" component="h3">
          Record a receipt event
        </Typography>
        <TextField
          label="Review due (ISO 8601 instant with offset)"
          placeholder="2026-12-01T17:00:00+03:00"
          value={dueAt}
          onChange={(event) => setDueAt(event.target.value)}
          error={dueAt.length > 0 && !validDue}
          helperText={
            dueAt.length > 0 && !validDue
              ? 'Include the offset or Z so the deadline is not read in your browser time zone.'
              : ' '
          }
          disabled={mutation.locked}
          required
        />
        <FormControlLabel
          control={<Checkbox checked={receiptReceived} onChange={(e) => setReceiptReceived(e.target.checked)} disabled={mutation.locked} />}
          label="The examiner's receipt is held (leave unticked if it was lost)"
        />
        <FormControlLabel
          control={<Checkbox checked={vivaRecorded} onChange={(e) => setVivaRecorded(e.target.checked)} disabled={mutation.locked} />}
          label="The viva the programme rule requires is recorded"
        />
        <Box>
          <Button
            variant="contained"
            disabled={!canSubmit}
            onClick={() =>
              void mutation.submit({ due_at: dueAt.trim(), receipt_received: receiptReceived, viva_recorded: vivaRecorded })
            }
          >
            Record receipt event
          </Button>
        </Box>
      </Stack>
      <ExaminationFailureAlert failure={mutation.failure} onRetry={() => void mutation.retry()} retryDisabled={!online} />
    </Box>
  );
}
