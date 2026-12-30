/**
 * Withdraw confirmation (US-03.2). Withdrawal ends the participation only; it
 * creates no conduct or ability judgment and keeps results and history
 * (feature 03 Edge Cases). The confirm button is single-flight with a stable
 * intent (INV-CONC-010). WithdrawParticipationDto carries only `intent_id`
 * (backend/src/activities/dto/activity-records.dto.ts), so no reason is asked.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { readActivityError, withdrawParticipation, type ParticipationRow } from './activitiesApi';
import { useSingleFlightIntent } from './ActivityPanelStates.helpers';

interface Props {
  participation: ParticipationRow | null;
  onClose: () => void;
  onWithdrawn: () => void;
}

export default function ParticipationWithdrawDialog({ participation, onClose, onWithdrawn }: Props) {
  const flight = useSingleFlightIntent();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    flight.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participation?.id]);

  const confirm = async () => {
    if (!participation) return;
    setError(null);
    try {
      const done = await flight.run((intent_id) =>
        withdrawParticipation(participation.id, { intent_id }),
      );
      if (done !== undefined) onWithdrawn();
    } catch (failure) {
      const { message } = readActivityError(failure);
      setError(message ?? 'The withdrawal was not confirmed. Try again; retrying is safe.');
    }
  };

  const name = participation?.learner_display_name || 'this learner';
  return (
    <Dialog
      open={participation !== null}
      onClose={flight.pending ? undefined : onClose}
      aria-labelledby="withdraw-participation-title"
    >
      <DialogTitle id="withdraw-participation-title">Withdraw participation?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          This ends the participation of {name} in this activity for period{' '}
          {participation?.period_id}. It does not record anything about conduct or ability. Results
          and history already recorded are kept.
        </DialogContentText>
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={flight.pending} autoFocus>
          Keep participation
        </Button>
        <Button
          color="warning"
          variant="contained"
          onClick={() => void confirm()}
          disabled={flight.pending}
        >
          {flight.pending ? 'Withdrawing...' : 'Withdraw participation'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
