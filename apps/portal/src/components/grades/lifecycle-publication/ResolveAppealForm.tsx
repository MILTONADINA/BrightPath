/**
 * FR-012 / US-01.12 — an impartial reviewer decides ONE appeal: confirm,
 * remand or correct, always with a reason and a notice of the next review
 * path. A CORRECT outcome appends a linked correction version that follows
 * the configured review path; the published grade is never rewritten. A
 * conflicted reviewer (appellant, preparer, earlier reviewer, or a declared
 * conflict) is refused by the server with 403 GRADE.REVIEW.CONFLICT.
 */
import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  APPEAL_OUTCOMES,
  resolveGradeAppeal,
  type GradeAppealOutcome,
  type GradeAppealView,
} from '@/lib/api/academic-publication/grade-appeals';
import {
  ACADEMIC_DECIMAL_PATTERN,
  ACADEMIC_REASON_MAX,
} from '@/lib/api/academic-publication/grade-publication';
import { LifecycleErrorAlert } from './LifecycleAlerts';
import { useIntentAction } from './useIntentAction';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const OUTCOME_LABEL: Record<GradeAppealOutcome, string> = {
  CONFIRM: 'Confirm the published grade',
  REMAND: 'Remand for re-marking',
  CORRECT: 'Correct (appends a linked correction version)',
};

interface Props {
  /** Pre-selected appeal id (e.g. one filed in this session). */
  appealId?: string;
  onResolved: (appeal: GradeAppealView) => void;
}

interface ResolvePayload {
  appealId: string;
  outcome: GradeAppealOutcome;
  reason: string;
  nextReviewNotice: string;
  correctedValue?: string;
  conflictDeclared: boolean;
}

export function validateResolution(p: Omit<ResolvePayload, 'conflictDeclared'>) {
  const errors: Partial<Record<'appealId' | 'reason' | 'notice' | 'value', string>> = {};
  if (!UUID_PATTERN.test(p.appealId.trim())) errors.appealId = 'Enter a valid appeal id';
  if (!p.reason.trim()) errors.reason = 'A decision reason is required';
  else if (p.reason.length > ACADEMIC_REASON_MAX) errors.reason = `At most ${ACADEMIC_REASON_MAX} characters`;
  if (!p.nextReviewNotice.trim()) errors.notice = 'Notice of the next review path is required';
  else if (p.nextReviewNotice.length > ACADEMIC_REASON_MAX)
    errors.notice = `At most ${ACADEMIC_REASON_MAX} characters`;
  if (p.outcome === 'CORRECT') {
    const v = (p.correctedValue ?? '').trim();
    if (!v) errors.value = 'A corrected value is required for a correction';
    else if (!ACADEMIC_DECIMAL_PATTERN.test(v)) errors.value = 'Use a plain decimal, e.g. 47 or 47.5';
  }
  return errors;
}

export function ResolveAppealForm({ appealId: initialId, onResolved }: Props) {
  const [appealId, setAppealId] = useState(initialId ?? '');
  const [outcome, setOutcome] = useState<GradeAppealOutcome>('CONFIRM');
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [value, setValue] = useState('');
  const [conflict, setConflict] = useState(false);
  const [touched, setTouched] = useState(false);
  const run = useCallback(
    (intentId: string, { appealId: id, ...rest }: ResolvePayload) =>
      resolveGradeAppeal(id, { intentId, ...rest }),
    [],
  );
  const action = useIntentAction(run);
  const { reset } = action;

  useEffect(() => {
    setAppealId(initialId ?? '');
    reset();
  }, [initialId, reset]);

  const payload = {
    appealId: appealId.trim(),
    outcome,
    reason: reason.trim(),
    nextReviewNotice: notice.trim(),
    correctedValue: outcome === 'CORRECT' ? value.trim() : undefined,
  };
  const errors = validateResolution(payload);
  const valid = Object.keys(errors).length === 0;
  const busy = action.locked || action.pending || !!action.result;
  const show = (k: keyof typeof errors) => (touched ? errors[k] : undefined);

  const handleSubmit = async () => {
    setTouched(true);
    if (!valid && !action.locked) return;
    const out = await action.submit({ ...payload, conflictDeclared: conflict });
    if (out) onResolved(out);
  };

  const decided = action.result;

  return (
    <Stack spacing={2} data-testid="resolve-appeal-form">
      <TextField
        label="Appeal id"
        value={appealId}
        onChange={(e) => setAppealId(e.target.value)}
        required
        disabled={busy}
        error={!!show('appealId')}
        helperText={show('appealId')}
      />
      <FormControl disabled={busy}>
        <FormLabel id="appeal-outcome-label">Outcome</FormLabel>
        <RadioGroup
          aria-labelledby="appeal-outcome-label"
          value={outcome}
          onChange={(e) => setOutcome(e.target.value as GradeAppealOutcome)}
        >
          {APPEAL_OUTCOMES.map((o) => (
            <FormControlLabel key={o} value={o} control={<Radio />} label={OUTCOME_LABEL[o]} />
          ))}
        </RadioGroup>
      </FormControl>
      {outcome === 'CORRECT' && (
        <TextField
          label="Corrected value"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
          disabled={busy}
          error={!!show('value')}
          helperText={show('value') ?? 'Appended as a new version; the published grade stays as history'}
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
        />
      )}
      <TextField
        label="Decision reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required
        multiline
        minRows={2}
        disabled={busy}
        error={!!show('reason')}
        helperText={show('reason')}
        slotProps={{ htmlInput: { maxLength: ACADEMIC_REASON_MAX } }}
      />
      <TextField
        label="Notice of the next review path"
        value={notice}
        onChange={(e) => setNotice(e.target.value)}
        required
        multiline
        minRows={2}
        disabled={busy}
        error={!!show('notice')}
        helperText={show('notice')}
        slotProps={{ htmlInput: { maxLength: ACADEMIC_REASON_MAX } }}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={conflict}
            onChange={(e) => setConflict(e.target.checked)}
            disabled={busy}
          />
        }
        label="I have a conflict of interest with this grade"
      />
      {conflict && (
        <Alert severity="warning">
          A reviewer with a conflict cannot decide this appeal; the server will refuse it.
        </Alert>
      )}
      <LifecycleErrorAlert error={action.error} />
      {decided && (
        <Alert severity="success" data-testid="appeal-decided">
          Appeal {decided.status.toLowerCase()}. Next review path: {decided.next_review_notice}
          {decided.correction_version_id
            ? ' A linked correction version was appended; the published grade is unchanged.'
            : ''}
        </Alert>
      )}
      <Button
        variant="contained"
        onClick={() => { void handleSubmit(); }}
        disabled={action.pending || !!decided}
        data-testid="resolve-submit"
        sx={{ alignSelf: 'flex-start' }}
      >
        {action.locked ? 'Retry decision' : 'Record decision'}
      </Button>
    </Stack>
  );
}
