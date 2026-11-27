/**
 * US-64.3 mark entry. The mark is an exact decimal string validated against the
 * assignment maximum; each save creates a new result version on top of the latest one
 * the grader saw (baseResultVersion), so a correction supersedes instead of overwriting.
 *
 * Return and Publish are gated by the school's approved review rule (BP-ASSESSMENT-POLICY-001,
 * LB-07-ACADEMIC). No route exposes that rule to the portal yet and the backend refuses
 * both actions without it, so they stay disabled (deny by default; open question).
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  type JourneyResultAction,
  classifyJourneyError,
  useAssignmentResultHistory,
  useJourneyIntent,
  useRecordAssignmentResult,
} from '@/hooks/queries/useLmsAssignmentJourney';
import { checkScore } from './decimalScore';
import { JourneyErrorNotice, JourneyLoadingSkeleton, JourneyOfflineNotice } from './JourneyStateNotice';

/** Flip only when an approved review rule is readable by the portal (open question). */
export const REVIEW_RULE_AVAILABLE = false;
const REVIEW_RULE_TOOLTIP = 'Your school has not approved a review rule for returning or publishing results yet.';

interface ResultEntryDialogProps {
  open: boolean;
  attemptId: string;
  learnerName: string;
  maxScore: string | number | null | undefined;
  onClose: () => void;
}

export function ResultEntryDialog({ open, attemptId, learnerName, maxScore, onClose }: ResultEntryDialogProps) {
  const online = useOnlineStatus();
  const intentFor = useJourneyIntent();
  const history = useAssignmentResultHistory(attemptId, open && online);
  const record = useRecordAssignmentResult(attemptId);
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [touched, setTouched] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);
  const latest = history.data?.data[0];
  const baseResultVersion = latest?.resultVersion ?? 0;
  const { reset } = record;

  useEffect(() => {
    if (!open) { reset(); setTouched(false); return; }
    if (latest) { setScore(latest.score); setFeedback(latest.feedback ?? ''); }
  }, [open, latest, reset]);
  useEffect(() => { if (record.data || record.error) bannerRef.current?.focus(); }, [record.data, record.error]);

  const check = checkScore(score, maxScore);
  const ready = online && history.isSuccess && check.ok && !record.isPending;

  const submit = (action: JourneyResultAction) => {
    setTouched(true);
    if (!check.ok || !ready) return;
    const trimmed = feedback.trim();
    // Same attempt + base + action + mark + feedback is the same intent; retry replays it.
    const intent_id = intentFor(JSON.stringify(['result', attemptId, baseResultVersion, action, check.score, trimmed]));
    record.mutate({ intent_id, score: check.score, feedback: trimmed || undefined, action, baseResultVersion });
  };

  const errorKind = record.error ? classifyJourneyError(record.error) : null;
  const gated = (label: string, action: JourneyResultAction) => (
    <Tooltip title={REVIEW_RULE_AVAILABLE ? '' : REVIEW_RULE_TOOLTIP}>
      <span>
        <Button
          variant="outlined"
          disabled={!REVIEW_RULE_AVAILABLE || !ready}
          onClick={() => submit(action)}
          aria-label={REVIEW_RULE_AVAILABLE ? label : `${label}. ${REVIEW_RULE_TOOLTIP}`}
        >
          {label}
        </Button>
      </span>
    </Tooltip>
  );

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="result-entry-title" fullWidth maxWidth="sm">
      <DialogTitle id="result-entry-title">Mark — {learnerName}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!online && <JourneyOfflineNotice />}
          {online && history.isLoading && <JourneyLoadingSkeleton rows={2} label="Loading latest result" />}
          {online && history.error && (
            <JourneyErrorNotice error={history.error} onRetry={() => void history.refetch()} fallbackTitle="Could not load the latest result" />
          )}
          <TextField
            label="Mark"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            onBlur={() => setTouched(true)}
            inputMode="decimal"
            required
            error={touched && !check.ok}
            helperText={touched && !check.ok ? check.message : `Out of ${maxScore ?? '—'} (up to 2 decimal places)`}
            slotProps={{ htmlInput: { 'aria-describedby': 'result-entry-mark-help', inputMode: 'decimal' }, formHelperText: { id: 'result-entry-mark-help' } }}
          />
          <TextField label="Feedback" value={feedback} onChange={(e) => setFeedback(e.target.value)} multiline minRows={4} slotProps={{ htmlInput: { maxLength: 10000 } }} />
          {latest && (
            <Alert severity="info" role="status">
              Saving creates version {baseResultVersion + 1}. Version {baseResultVersion} stays in the history.
            </Alert>
          )}
          <div ref={bannerRef} tabIndex={-1} aria-live="polite">
            {record.data && (
              <Alert severity="success">
                {record.data.replayed ? 'Already saved. ' : 'Saved. '}Result version {record.data.body.resultVersion} ({record.data.body.state.toLowerCase()}).
              </Alert>
            )}
            {errorKind === 'staleBase' && (
              <Alert severity="warning">Someone saved a newer result. Reload the history before saving again.</Alert>
            )}
            {errorKind === 'scoreOutOfRange' && (
              <Alert severity="error">The mark is outside the assignment maximum. Nothing was saved.</Alert>
            )}
            {record.error && errorKind !== 'staleBase' && errorKind !== 'scoreOutOfRange' && (
              <JourneyErrorNotice error={record.error} fallbackTitle="Could not save the result" />
            )}
          </div>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {gated('Return', 'RETURN')}
        {gated('Publish', 'PUBLISH')}
        <Button variant="contained" disabled={!ready} onClick={() => submit('SAVE')}>
          {record.isPending ? 'Saving…' : 'Save draft'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
