/**
 * Opens an external transfer request (FR-011 stage 1). A request is only a request: it
 * grants no access to any learner record on either side. The body is the closed set the
 * server accepts: direction, the local learner (transfer out only) and the counterpart
 * reference. The school and the actor come from the server session.
 */
import { useId, useState, type FormEvent } from 'react';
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
  TRANSFER_DIRECTIONS,
  TRANSFER_REF_PATTERN,
  TRANSFER_UUID_PATTERN,
  openTransfer,
  type TransferDirection,
  type TransferOpenBody,
  type TransferSaga,
} from '@/lib/api/learner-membership/transfers';
import { TRANSFER_DIRECTION_LABELS } from './transfer-stage-model';
import { TRANSFER_REF_HELP } from './TransferActionForms';
import { TRANSFER_UNSAVED_COPY, TransferFailureView, TransferHeldRequestNotice } from './TransferStateViews';
import { useIntentAction } from './useTransferRequest';

interface TransferOpenRequestDialogProps {
  open: boolean;
  online: boolean;
  /** Optional learner reference handed over by the calling screen (transfer out). */
  initialLearnerId?: string;
  onClose: () => void;
  onOpened: (saga: TransferSaga) => void;
}

export function TransferOpenRequestDialog(props: TransferOpenRequestDialogProps) {
  const { open, online, initialLearnerId, onClose, onOpened } = props;
  const titleId = useId();
  const [direction, setDirection] = useState<TransferDirection | ''>('');
  const [learnerId, setLearnerId] = useState(initialLearnerId ?? '');
  const [counterpart, setCounterpart] = useState('');
  const [errors, setErrors] = useState<{ direction?: string; learnerId?: string; counterpart?: string }>({});
  const action = useIntentAction((body: TransferOpenBody, intentId: string) => openTransfer(body, intentId), onOpened);
  const frozen = action.locked || action.status === 'sending';

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (action.locked) {
      void action.retry();
      return;
    }
    const next: typeof errors = {};
    if (direction === '') next.direction = 'Choose the direction of the transfer.';
    if (direction === 'out' && !TRANSFER_UUID_PATTERN.test(learnerId.trim())) {
      next.learnerId = 'Enter the learner reference shown on the learner record.';
    }
    if (!TRANSFER_REF_PATTERN.test(counterpart.trim())) next.counterpart = `Enter a valid reference. ${TRANSFER_REF_HELP}`;
    setErrors(next);
    if (direction === '' || Object.keys(next).length > 0) return;
    void action.submit({
      direction,
      counterpart_ref: counterpart.trim(),
      ...(direction === 'out' ? { learner_id: learnerId.trim() } : {}),
    });
  };

  return (
    <Dialog open={open} onClose={frozen ? undefined : onClose} aria-labelledby={titleId} fullWidth maxWidth="sm">
      <DialogTitle id={titleId}>Open a transfer request</DialogTitle>
      <Box component="form" noValidate onSubmit={onSubmit}>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="body2">
            A request grants no access to any learner record. Each later stage is recorded
            separately. {TRANSFER_UNSAVED_COPY}
          </Typography>
          <FormControl component="fieldset" error={Boolean(errors.direction)} disabled={frozen}>
            <FormLabel component="legend">Direction</FormLabel>
            <RadioGroup value={direction} onChange={(event) => setDirection(event.target.value as TransferDirection)}>
              {TRANSFER_DIRECTIONS.map((value) => (
                <FormControlLabel key={value} value={value} control={<Radio />} label={TRANSFER_DIRECTION_LABELS[value]} />
              ))}
            </RadioGroup>
            {errors.direction ? <FormHelperText role="alert">{errors.direction}</FormHelperText> : null}
          </FormControl>
          {direction === 'out' ? (
            <TextField
              label="Learner reference"
              value={learnerId}
              onChange={(event) => setLearnerId(event.target.value)}
              required
              disabled={frozen}
              error={Boolean(errors.learnerId)}
              helperText={errors.learnerId ?? 'The learner must belong to this school. No learner record is shown here.'}
              slotProps={{ htmlInput: { maxLength: 36, autoComplete: 'off' } }}
            />
          ) : null}
          <TextField
            label="Counterpart institution reference"
            value={counterpart}
            onChange={(event) => setCounterpart(event.target.value)}
            required
            disabled={frozen}
            error={Boolean(errors.counterpart)}
            helperText={errors.counterpart ?? TRANSFER_REF_HELP}
            slotProps={{ htmlInput: { maxLength: 200, autoComplete: 'off', dir: 'auto' } }}
          />
          {action.failure ? (
            <TransferFailureView
              failure={action.failure}
              onRetry={action.locked ? () => void action.retry() : undefined}
              retryLabel="Retry the same request"
              onDiscard={action.locked ? action.discard : undefined}
            />
          ) : null}
          {action.locked ? <TransferHeldRequestNotice /> : null}
          {!online ? <FormHelperText>Offline: nothing can be sent and nothing is queued.</FormHelperText> : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={frozen}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!online || action.status === 'sending'}>
            {action.status === 'sending' ? 'Sending…' : action.locked ? 'Retry the same request' : 'Open request'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
