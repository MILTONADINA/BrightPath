/**
 * Accessible override dialog (feature 67, FR-014, US-67.6). Records a
 * reasoned correction of a prerequisite graph version or a learner's
 * completion-evidence version. The server appends a record and never edits
 * history; the receipt it returns (and the earlier override it supersedes) is
 * what this dialog shows. A reason is required. Mount it only when the server
 * grants the override capability; the backend still refuses otherwise.
 * Keyboard operable (native MUI controls); MUI returns focus to the trigger.
 */

import { useSingleFlightMutation } from '@/hooks/useSingleFlightMutation';
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import { useRecordLmsUnlockOverride } from '@/hooks/queries/useLmsUnlocking';
import { newLmsIntentId } from '@/lib/api/lms/topics';
import {
  LMS_REASON_MAX,
  type LmsUnlockOverrideKind,
  type LmsUnlockOverrideResult,
} from '@/lib/api/lms/unlocking';
import { describeLmsFailure, useLmsOnline } from '../topics/lmsDiscussionErrors';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface OverrideDialogProps {
  open: boolean;
  onClose: () => void;
  courseId: string;
  organizationId: string;
  moduleId: string;
  moduleLabel: string;
}

export function OverrideDialog({ open, onClose, courseId, organizationId, moduleId, moduleLabel }: OverrideDialogProps) {
  const [kind, setKind] = useState<LmsUnlockOverrideKind>('prerequisite');
  const [version, setVersion] = useState('');
  const [learnerId, setLearnerId] = useState('');
  const [seen, setSeen] = useState('');
  const [reason, setReason] = useState('');
  const [receipt, setReceipt] = useState<LmsUnlockOverrideResult | null>(null);
  const intent = useRef<{ key: string; id: string } | null>(null);
  const online = useLmsOnline();
  const record = useRecordLmsUnlockOverride();
  const send = useSingleFlightMutation(record.mutate);
  const failure = record.error ? describeLmsFailure(record.error) : null;

  const versionNumber = Number(version);
  const versionValid = Number.isInteger(versionNumber) && versionNumber >= 1;
  const learnerValid = kind === 'prerequisite' || UUID_RE.test(learnerId.trim());
  const seenNumber = Number(seen);
  const seenValid = kind === 'prerequisite' || (Number.isInteger(seenNumber) && seenNumber >= 1);
  const reasonTrimmed = reason.trim();
  const reasonValid = reasonTrimmed.length > 0 && reason.length <= LMS_REASON_MAX;
  const canSubmit = online && versionValid && learnerValid && seenValid && reasonValid && !record.isPending && !receipt;

  const close = () => {
    if (record.isPending) return;
    setKind('prerequisite');
    setVersion('');
    setLearnerId('');
    setSeen('');
    setReason('');
    setReceipt(null);
    intent.current = null;
    record.reset();
    onClose();
  };

  const submit = () => {
    if (!canSubmit) return;
    const input = {
      courseId,
      organizationId,
      kind,
      moduleId,
      learnerId: kind === 'completion' ? learnerId.trim() : undefined,
      correctedVersion: versionNumber,
      seenEvidenceVersion: kind === 'completion' ? seenNumber : undefined,
      reason,
    };
    const key = JSON.stringify(input);
    if (!intent.current || intent.current.key !== key) {
      intent.current = { key, id: newLmsIntentId() };
    }
    send({ ...input, intentId: intent.current.id }, { onSuccess: setReceipt });
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby="lms-override-title" fullWidth maxWidth="sm">
      <DialogTitle id="lms-override-title">Correct unlocking for {moduleLabel}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          An override adds a reasoned correction. Earlier records are kept and
          the new record names the one it replaces.
        </DialogContentText>
        {!online && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            You are offline. Overrides are recorded online only; nothing is queued.
          </Alert>
        )}
        <FormControl component="fieldset" sx={{ mb: 2 }} disabled={record.isPending || Boolean(receipt)}>
          <FormLabel component="legend">What is being corrected</FormLabel>
          <RadioGroup
            value={kind}
            onChange={(e) => setKind(e.target.value as LmsUnlockOverrideKind)}
          >
            <FormControlLabel value="prerequisite" control={<Radio />} label="The prerequisite graph version for this module" />
            <FormControlLabel value="completion" control={<Radio />} label="A learner's completion-evidence version" />
          </RadioGroup>
        </FormControl>
        <Box sx={{ display: 'grid', gap: 2 }}>
          <TextField
            label={kind === 'prerequisite' ? 'Corrected graph version' : 'Corrected completion-evidence version'}
            type="number"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            required
            disabled={record.isPending || Boolean(receipt)}
            error={version !== '' && !versionValid}
            helperText={version !== '' && !versionValid ? 'Enter a whole number of 1 or more.' : ' '}
            slotProps={{ htmlInput: { min: 1, step: 1, inputMode: 'numeric' } }}
          />
          {kind === 'completion' && (
            <TextField
              label="Latest version you have seen"
              type="number"
              value={seen}
              onChange={(e) => setSeen(e.target.value)}
              required
              disabled={Boolean(receipt)}
              helperText="The override is refused if newer evidence is on file."
              slotProps={{ htmlInput: { min: 1, step: 1, inputMode: 'numeric' } }}
            />
          )}
          {kind === 'completion' && (
            <TextField
              label="Learner profile ID"
              value={learnerId}
              onChange={(e) => setLearnerId(e.target.value)}
              required
              disabled={record.isPending || Boolean(receipt)}
              error={learnerId !== '' && !learnerValid}
              helperText={learnerId !== '' && !learnerValid ? 'Enter the learner profile ID.' : ' '}
            />
          )}
          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            multiline
            minRows={3}
            disabled={record.isPending || Boolean(receipt)}
            error={reason.length > LMS_REASON_MAX}
            helperText={`${reason.length} of ${LMS_REASON_MAX} characters. A reason is required and is kept with the record.`}
          />
        </Box>
        {failure && (
          <Alert severity={failure.kind === 'unavailable' ? 'info' : 'error'} sx={{ mt: 2 }}>
            {failure.message}
          </Alert>
        )}
        <Box role="status" aria-live="polite" sx={{ mt: 2 }}>
          {receipt && (
            <Alert severity="success">
              Override recorded (reference {receipt.override_id}).{' '}
              {receipt.supersedes_id
                ? `It replaces the earlier override ${receipt.supersedes_id}, which is kept in the history.`
                : 'It is the first override for this module; no earlier record was replaced.'}
            </Alert>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={record.isPending}>
          {receipt ? 'Close' : 'Cancel'}
        </Button>
        {!receipt && (
          <Button variant="contained" onClick={submit} disabled={!canSubmit}>
            {record.isPending ? 'Recording…' : 'Record override'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default OverrideDialog;
