/**
 * FR-005: append a reasoned correction / exception / appeal to one batch item.
 * The original outcome stays visible; history is never rewritten. A mistaken
 * enrolment is corrected only by withdraw (here) then re-enrol (a new item).
 * MUI Dialog returns focus to the button that opened it on close.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  LEARNER_BATCH_SUPERSEDE_KINDS,
  LEARNER_BATCH_SUPERSEDE_REASON_CLASSES,
  LEARNER_BATCH_SUPERSEDING_OUTCOMES,
  newLearnerBatchIntentId,
  supersedeLearnerBatchItem,
  type LearnerBatchItem,
  type LearnerBatchSupersedeInput,
} from '@/lib/api/learner-batches';
import { classifyLearnerBatchError, type LearnerBatchError } from './roster-batch-session';
import type { RosterBatchStringKey, RosterBatchT } from './roster-batch.strings';
import { SUPERSEDING_OUTCOME_LABELS } from './RosterBatchSupersedeDialog.helpers';

const SUPERSEDE_KIND_LABELS: Record<LearnerBatchSupersedeInput['kind'], RosterBatchStringKey> = {
  correction: 'kindCorrection',
  exception: 'kindException',
  appeal: 'kindAppeal',
};
const REASON_LABELS: Record<LearnerBatchSupersedeInput['reason_class'], RosterBatchStringKey> = {
  wrong_learner: 'reasonWrongLearner',
  wrong_target: 'reasonWrongTarget',
  data_entry_error: 'reasonDataEntry',
  policy_exception: 'reasonPolicyException',
  appeal_decision: 'reasonAppealDecision',
};

interface Props {
  batchId: string;
  item: LearnerBatchItem | null;
  online: boolean;
  t: RosterBatchT;
  onClose: () => void;
  onDone: (item: LearnerBatchItem) => void;
}

export function RosterBatchSupersedeDialog({ batchId, item, online, t, onClose, onDone }: Props) {
  const [kind, setKind] = useState<LearnerBatchSupersedeInput['kind']>('correction');
  const [reason, setReason] = useState<LearnerBatchSupersedeInput['reason_class']>('data_entry_error');
  const [outcome, setOutcome] = useState<LearnerBatchSupersedeInput['outcome']>('resubmission_required');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<LearnerBatchError | null>(null);
  // One intent per opened dialog: a double submit or retry is the same request.
  const intent = useRef<string | null>(null);
  const draft = { kind, reason, outcome };
  const markSaved = useUnsavedDraft(draft, busy);
  const leave = useGuardedLeave();
  const close = () => { if (!busy) void leave(async () => onClose()); };

  useEffect(() => {
    intent.current = item ? newLearnerBatchIntentId() : null;
    setKind('correction');
    setReason('data_entry_error');
    setOutcome('resubmission_required');
    markSaved({ kind: 'correction', reason: 'data_entry_error', outcome: 'resubmission_required' });
    setError(null);
    setBusy(false);
  }, [item, markSaved]);

  const outcomes = useMemo(
    () =>
      LEARNER_BATCH_SUPERSEDING_OUTCOMES.filter(
        (o) => o !== 'withdrawn' || (kind === 'correction' && item?.outcome === 'committed'),
      ),
    [item?.outcome, kind],
  );

  useEffect(() => {
    if (!outcomes.includes(outcome)) setOutcome(outcomes[0]);
  }, [outcome, outcomes]);

  const submit = async () => {
    if (!item || !intent.current || !online) return;
    setBusy(true);
    setError(null);
    try {
      await supersedeLearnerBatchItem(batchId, item.item_index, {
        intent_id: intent.current,
        kind,
        reason_class: reason,
        outcome,
      });
      markSaved(draft);
      onDone(item);
    } catch (raw) {
      setError(classifyLearnerBatchError(raw));
    } finally {
      setBusy(false);
    }
  };

  const fieldSx = { '& .MuiInputBase-root': { minBlockSize: 48 } };

  return (
    <Dialog open={item !== null} onClose={close} aria-labelledby="roster-supersede-title" fullWidth maxWidth="sm">
      <DialogTitle id="roster-supersede-title">{t('supersedeTitle')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <DialogContentText>{t('supersedeBody')}</DialogContentText>
          <TextField select disabled={busy} label={t('supersedeKind')} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} sx={fieldSx}>
            {LEARNER_BATCH_SUPERSEDE_KINDS.map((k) => (
              <MenuItem key={k} value={k}>{t(SUPERSEDE_KIND_LABELS[k])}</MenuItem>
            ))}
          </TextField>
          <TextField select disabled={busy} label={t('supersedeReason')} value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} sx={fieldSx}>
            {LEARNER_BATCH_SUPERSEDE_REASON_CLASSES.map((r) => (
              <MenuItem key={r} value={r}>{t(REASON_LABELS[r])}</MenuItem>
            ))}
          </TextField>
          <TextField select disabled={busy} label={t('supersedeOutcome')} value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)} sx={fieldSx}>
            {outcomes.map((o) => (
              <MenuItem key={o} value={o}>{t(SUPERSEDING_OUTCOME_LABELS[o])}</MenuItem>
            ))}
          </TextField>
          {outcome === 'withdrawn' && <Alert severity="warning">{t('supersedeWithdrawWarning')}</Alert>}
          {!online && <Alert severity="warning">{t('offline')}</Alert>}
          {error && (
            <Alert severity="error" role="alert">
              {t('errorTitle')}. {error.code ? t('errorCode', { code: error.code }) : null}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={close} disabled={busy} sx={{ minBlockSize: 48 }}>
          {t('close')}
        </Button>
        <Button variant="contained" onClick={() => void submit()} disabled={busy || !online} sx={{ minBlockSize: 48 }}>
          {t('supersedeSubmit')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
