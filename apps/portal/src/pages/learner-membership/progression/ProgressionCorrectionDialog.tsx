/**
 * Correction or appeal outcome for one decision (FR-009, FR-012; US-22.1, US-22.2). A
 * correction is appended and linked to the decision; the original decision and its history
 * are never rewritten. An appeal outcome must come from a different person from the one who
 * decided; the server enforces that and this screen explains the refusal.
 */
import { useId, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  PROGRESSION_CORRECTION_KINDS,
  PROGRESSION_CORRECTION_OUTCOMES,
  correctProgressionDecision,
  type ProgressionCorrection,
  type ProgressionCorrectionBody,
  type ProgressionCorrectionKind,
  type ProgressionCorrectionOutcome,
  type ProgressionDecision,
} from '@/lib/api/learner-membership/progression';
import {
  correctionKindLabel, correctionOutcomeLabel, decisionKindLabel, formatRecordedAt,
} from '../progression-copy';
import { ProgressionActionFailure, ProgressionUnsavedNotice } from './ProgressionStateViews';
import { TARGET_SX } from './ProgressionStateViews.helpers';
import { checkReason, checkUuid, hasErrors, REASON_MAX, UUID_HELP, type FieldErrors } from './progression-validation';
import { useProgressionAction } from './useProgressionRequest';

type Key = 'kind' | 'outcome' | 'reason' | 'replacement';

interface CorrectionDialogProps {
  decision: ProgressionDecision;
  online: boolean;
  onClose: () => void;
  onRecorded: (correction: ProgressionCorrection) => void;
  onReload: () => void;
}

export function ProgressionCorrectionDialog({ decision, online, onClose, onRecorded, onReload }: CorrectionDialogProps) {
  const titleId = useId();
  const [kind, setKind] = useState<ProgressionCorrectionKind | ''>('');
  const [outcome, setOutcome] = useState<ProgressionCorrectionOutcome | ''>('');
  const [reason, setReason] = useState('');
  const [replacement, setReplacement] = useState('');
  const [errors, setErrors] = useState<FieldErrors<Key>>({});
  const action = useProgressionAction(
    (body: ProgressionCorrectionBody, intentId: string) => correctProgressionDecision(decision.id, body, intentId),
    onRecorded,
  );
  const frozen = action.locked || action.status === 'sending';

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (action.locked) {
      void action.retry();
      return;
    }
    const next: FieldErrors<Key> = {
      kind: kind === '' ? 'Choose what you are recording.' : undefined,
      outcome: outcome === '' ? 'Choose the outcome.' : undefined,
      reason: checkReason(reason),
      replacement: replacement.trim() ? checkUuid(replacement) : undefined,
    };
    setErrors(next);
    if (hasErrors(next) || kind === '' || outcome === '') return;
    void action.submit({
      kind,
      outcome,
      reason: reason.trim(),
      ...(replacement.trim() ? { replacement_decision_id: replacement.trim() } : {}),
    });
  };

  const radio = <T extends string>(legend: string, key: Key, values: readonly T[], value: string, set: (v: T) => void, label: (v: string) => string) => (
    <FormControl component="fieldset" required error={Boolean(errors[key])} disabled={frozen}>
      <FormLabel component="legend">{legend}</FormLabel>
      <RadioGroup value={value} onChange={(event) => set(event.target.value as T)}>
        {values.map((v) => <FormControlLabel key={v} value={v} control={<Radio />} label={label(v)} />)}
      </RadioGroup>
      {errors[key] ? <FormHelperText role="alert">{errors[key]}</FormHelperText> : null}
    </FormControl>
  );

  return (
    <Dialog open onClose={frozen ? undefined : onClose} aria-labelledby={titleId} fullWidth maxWidth="sm">
      <DialogTitle id={titleId}>Correction or appeal outcome</DialogTitle>
      <Box component="form" noValidate onSubmit={onSubmit}>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="body2">
            For the {decisionKindLabel(decision.kind)} decision recorded {formatRecordedAt(decision.created_at)}.
            This is added to the history and linked to that decision. The decision itself is not changed or removed.
          </Typography>
          <ProgressionUnsavedNotice />
          {action.status === 'succeeded' ? (
            <Alert severity="success" role="status" data-state="success">Recorded and linked to the decision.</Alert>
          ) : (
            <>
              {radio('What you are recording', 'kind', PROGRESSION_CORRECTION_KINDS, kind, setKind, correctionKindLabel)}
              {kind === 'appeal_outcome' ? (
                <Typography variant="body2">An appeal must be reviewed by someone other than the person who decided.</Typography>
              ) : null}
              {radio('Outcome', 'outcome', PROGRESSION_CORRECTION_OUTCOMES, outcome, setOutcome, correctionOutcomeLabel)}
              <TextField
                label="Reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                multiline
                minRows={3}
                disabled={frozen}
                error={Boolean(errors.reason)}
                helperText={errors.reason ?? 'Visible only to the people who decide and review.'}
                slotProps={{ htmlInput: { maxLength: REASON_MAX, dir: 'auto' } }}
              />
              <TextField
                label="Replacement decision reference (optional)"
                value={replacement}
                onChange={(event) => setReplacement(event.target.value)}
                disabled={frozen}
                error={Boolean(errors.replacement)}
                helperText={errors.replacement ?? `Only when a new decision replaces this one. ${UUID_HELP}`}
                slotProps={{ htmlInput: { maxLength: 36, autoComplete: 'off' } }}
              />
              <ProgressionActionFailure action={action} onReload={onReload} />
            </>
          )}
          {!online ? <FormHelperText>Offline: nothing can be sent and nothing is queued.</FormHelperText> : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={frozen} sx={TARGET_SX}>{action.status === 'succeeded' ? 'Close' : 'Cancel'}</Button>
          {action.status !== 'succeeded' ? (
            <Button type="submit" variant="contained" disabled={!online || action.status === 'sending'} sx={TARGET_SX}>
              {action.status === 'sending' ? 'Sending…' : action.locked ? 'Retry the same request' : 'Record'}
            </Button>
          ) : null}
        </DialogActions>
      </Box>
    </Dialog>
  );
}
