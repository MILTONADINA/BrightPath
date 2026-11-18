/**
 * Record one deliberate occupancy observation (US-06.3, FR-003). There is no
 * default state: the observer chooses Present or Absent. The observed time is
 * frozen when the dialog opens so a same-intent retry carries the identical
 * payload. A contradiction (UNCERTAIN_STATE) is stored by the server and shown
 * as "sent for reconciliation"; it is never retried.
 */
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useRecordObservation } from '@/hooks/useBoarding/use-occupancy';
import type { RecordObservationInput } from '@/lib/api/boarding/occupancy';
import { msg } from './custody-messages';
import { classifyCustodyError, codeIs } from './custody-request';
import { useAttemptIntent } from './use-attempt-intent';
import { CustodyDenied, CustodyUnavailable, NotConfirmedAlert } from './CustodyStates';

type Outcome = 'idle' | 'uncertain' | 'not_confirmed' | 'denied' | 'unavailable' | 'refused';

function localNow(): string {
  const now = new Date();
  now.setSeconds(0, 0);
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function ObservationDialog({
  learnerId,
  learnerLabel,
  online,
  onClose,
  onSaved,
}: {
  learnerId: string;
  learnerLabel: string;
  online: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const record = useRecordObservation();
  const attempt = useAttemptIntent();
  const [state, setState] = useState<'' | 'PRESENT' | 'ABSENT'>('');
  const [location, setLocation] = useState('');
  const [observedLocal, setObservedLocal] = useState(localNow);
  const [outcome, setOutcome] = useState<Outcome>('idle');

  const observedDate = new Date(observedLocal);
  const input: RecordObservationInput | null =
    state && location.trim() && !Number.isNaN(observedDate.getTime())
      ? {
          learner_id: learnerId,
          physical_state: state,
          location: location.trim(),
          observed_at: observedDate.toISOString(),
        }
      : null;

  const save = () => {
    if (!input || !online || record.isPending) return;
    const intent = attempt.intentFor(JSON.stringify(input));
    setOutcome('idle');
    record.mutate(
      { input, intent },
      {
        onSuccess: () => {
          attempt.clear();
          onSaved();
        },
        onError: (error) => {
          const { kind, code } = classifyCustodyError(error);
          if (kind === 'not_confirmed') {
            setOutcome('not_confirmed');
            return;
          }
          attempt.clear();
          if (codeIs(code, 'UNCERTAIN_STATE')) setOutcome('uncertain');
          else if (kind === 'denied' || kind === 'unavailable') setOutcome(kind);
          else setOutcome('refused');
        },
      },
    );
  };

  const done = outcome === 'uncertain';
  return (
    <Dialog open onClose={onClose} aria-labelledby="observation-title" fullWidth maxWidth="sm">
      <DialogTitle id="observation-title">
        {msg('occupancy.dialogTitle')}: {learnerLabel}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <FormControl component="fieldset" required disabled={done}>
            <FormLabel component="legend">{msg('occupancy.stateLabel')}</FormLabel>
            <RadioGroup value={state} onChange={(event) => setState(event.target.value as 'PRESENT' | 'ABSENT')}>
              <FormControlLabel value="PRESENT" control={<Radio sx={{ minHeight: 48 }} />} label={msg('physical.PRESENT')} />
              <FormControlLabel value="ABSENT" control={<Radio sx={{ minHeight: 48 }} />} label={msg('physical.ABSENT')} />
            </RadioGroup>
          </FormControl>
          <TextField
            required
            disabled={done}
            label={msg('occupancy.location')}
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 120 } }}
          />
          <TextField
            required
            disabled={done}
            type="datetime-local"
            label={msg('occupancy.observedAt')}
            value={observedLocal}
            onChange={(event) => setObservedLocal(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <div aria-live="polite">
            {outcome === 'uncertain' ? (
              <Alert
                severity="info"
                data-testid="occupancy-uncertain"
                action={
                  <Button component={RouterLink} to="/boarding/reconciliation" color="inherit" sx={{ minHeight: 48 }}>
                    {msg('occupancy.reconciliationLink')}
                  </Button>
                }
              >
                {msg('occupancy.uncertain')}
              </Alert>
            ) : null}
            {outcome === 'not_confirmed' ? (
              <NotConfirmedAlert onRetry={save} disabled={!online || record.isPending} />
            ) : null}
            {outcome === 'denied' ? <CustodyDenied /> : null}
            {outcome === 'unavailable' ? <CustodyUnavailable /> : null}
            {outcome === 'refused' ? (
              <Alert severity="error" role="alert">
                {msg('state.refused')}
              </Alert>
            ) : null}
            {!online ? (
              <Alert severity="warning" role="alert">
                {msg('offline.onlineOnly')}
              </Alert>
            ) : null}
          </div>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ minHeight: 48 }}>
          {msg('occupancy.cancel')}
        </Button>
        {!done ? (
          <Button
            variant="contained"
            onClick={save}
            disabled={!input || !online || record.isPending}
            sx={{ minHeight: 48 }}
          >
            {msg('occupancy.save')}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
