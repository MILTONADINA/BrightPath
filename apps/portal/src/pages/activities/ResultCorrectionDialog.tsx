/**
 * Result correction dialog (US-03.4, BP-ACTIVITY-ACHIEVEMENT-RECORD-001).
 * Sends `base_version`, a new `source_ref` and a required reason. A 409
 * ACTIVITY.RESULT.STALE_SOURCE is surfaced as a blocking error that states the
 * prior results are unchanged; a 403 ACTIVITY.RESULT.CORRECTOR_REQUIRED says
 * only the configured corrector may correct. Single-flight (INV-CONC-010).
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { correctResult, hasErrorCode, readActivityError, type ResultRow } from './activitiesApi';
import { useSingleFlightIntent } from './ActivityPanelStates.helpers';

interface Props {
  result: ResultRow | null;
  onClose: () => void;
  onCorrected: () => void;
}

type Failure = { kind: 'stale' } | { kind: 'corrector' } | { kind: 'other'; message: string };

export default function ResultCorrectionDialog({ result, onClose, onCorrected }: Props) {
  const flight = useSingleFlightIntent();
  const [value, setValue] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [reason, setReason] = useState('');
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    setValue(result?.value ?? '');
    setSourceRef('');
    setReason('');
    setFailure(null);
    flight.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.id, result?.current_version]);

  const edit = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    flight.reset();
  };

  const ready = value.trim() !== '' && sourceRef.trim() !== '' && reason.trim() !== '';

  const submit = async () => {
    if (!result || !ready) return;
    setFailure(null);
    try {
      const done = await flight.run((intent_id) =>
        correctResult(result.id, {
          base_version: result.current_version,
          value: value.trim(),
          source_ref: sourceRef.trim(),
          reason: reason.trim(),
          intent_id,
        }),
      );
      if (done !== undefined) onCorrected();
    } catch (error) {
      if (hasErrorCode(error, 'STALE_SOURCE')) setFailure({ kind: 'stale' });
      else if (hasErrorCode(error, 'CORRECTOR_REQUIRED')) setFailure({ kind: 'corrector' });
      else
        setFailure({
          kind: 'other',
          message: readActivityError(error).message ?? 'The correction was not confirmed. Try again.',
        });
    }
  };

  return (
    <Dialog
      open={result !== null}
      onClose={flight.pending ? undefined : onClose}
      aria-labelledby="result-correction-title"
    >
      <DialogTitle id="result-correction-title">
        Correct result (version {result?.current_version})
      </DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          A correction adds a new version. Earlier versions are kept, and the result stays private.
        </DialogContentText>
        <Stack spacing={2}>
          <TextField label="Corrected result" required value={value}
            onChange={(e) => edit(setValue)(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }} />
          <TextField label="Source of the correction" required value={sourceRef}
            onChange={(e) => edit(setSourceRef)(e.target.value)}
            helperText="For example the score sheet or official record this correction comes from."
            slotProps={{ htmlInput: { maxLength: 255 } }} />
          <TextField label="Reason for the correction" required multiline minRows={2} value={reason}
            onChange={(e) => edit(setReason)(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }} />
          {failure?.kind === 'stale' ? (
            <Alert severity="error" role="alert">
              <AlertTitle>The result changed since you opened it</AlertTitle>
              Your correction was based on version {result?.current_version}, which is no longer
              current. Nothing was changed and earlier results are kept. Close this dialog, reload
              the results and correct the current version.
            </Alert>
          ) : null}
          {failure?.kind === 'corrector' ? (
            <Alert severity="error" role="alert">
              Only the configured corrector for this activity can correct results. Nothing was
              changed.
            </Alert>
          ) : null}
          {failure?.kind === 'other' ? <Alert severity="error">{failure.message}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={flight.pending}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => void submit()}
          disabled={!ready || flight.pending || failure?.kind === 'stale'}>
          {flight.pending ? 'Saving...' : 'Save correction'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
