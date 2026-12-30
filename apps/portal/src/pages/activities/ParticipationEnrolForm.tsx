/**
 * Record one learner's participation (US-03.2). Rendered only when
 * ACTIVITY_PARTICIPATION_RECORD is enabled (INV-TRUTH-003). The submit button
 * is single-flight and replay-safe (INV-CONC-010): it sends an
 * `Idempotency-Key` and a stable `intent_id`, kept across a failed or
 * unconfirmed attempt and renewed only when the learner or period changes or
 * after a confirmed success. Consent and custody are never sent from here;
 * the server reads them at commit (FR-010).
 *
 * OPEN QUESTION: the spec names no learner-picker read for this screen, so
 * the learner is entered by its school learner id.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { enrolParticipation, readActivityError } from './activitiesApi';
import { useSingleFlightIntent } from './ActivityPanelStates.helpers';
import { participationRefusalCode, type ParticipationRefusalCode } from './participationRefusals';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ParticipationRefusal {
  key: string;
  learner_id: string;
  period_id: string;
  code: ParticipationRefusalCode;
}

interface Props {
  activityId: string;
  onRecorded: () => void;
  onRefused: (refusal: ParticipationRefusal) => void;
}

export default function ParticipationEnrolForm({ activityId, onRecorded, onRefused }: Props) {
  const [learnerId, setLearnerId] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const flight = useSingleFlightIntent();

  const learnerValid = UUID.test(learnerId.trim());
  const periodValid = periodId.trim().length > 0 && periodId.trim().length <= 64;

  const change = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    flight.reset();
  };

  const submit = async () => {
    if (!learnerValid || !periodValid) return;
    setError(null);
    const learner_id = learnerId.trim();
    const period_id = periodId.trim();
    try {
      const recorded = await flight.run((intent_id) =>
        enrolParticipation(activityId, { learner_id, period_id, intent_id }),
      );
      if (recorded !== undefined) {
        setLearnerId('');
        setPeriodId('');
        onRecorded();
      }
    } catch (failure) {
      const code = participationRefusalCode(failure);
      if (code) {
        onRefused({ key: flight.currentIntentId(), learner_id, period_id, code });
        flight.reset();
        return;
      }
      const { message } = readActivityError(failure);
      setError(
        message ??
          'The participation was not confirmed. Try again; retrying sends the same request and cannot create a second enrolment.',
      );
    }
  };

  return (
    <Box
      component="form"
      aria-label="Record participation"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}
    >
      <TextField
        label="Learner ID"
        size="small"
        required
        value={learnerId}
        onChange={(e) => change(setLearnerId)(e.target.value)}
        error={learnerId.length > 0 && !learnerValid}
        helperText={learnerId.length > 0 && !learnerValid ? 'Enter the learner ID from the school register.' : ' '}
        sx={{ minWidth: 280 }}
      />
      <TextField
        label="Period"
        size="small"
        required
        value={periodId}
        onChange={(e) => change(setPeriodId)(e.target.value)}
        helperText=" "
        slotProps={{ htmlInput: { maxLength: 64 } }}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={!learnerValid || !periodValid || flight.pending}
        aria-busy={flight.pending}
      >
        {flight.pending ? 'Recording...' : 'Record participation'}
      </Button>
      {error ? (
        <Alert severity="error" sx={{ flexBasis: '100%' }}>
          {error}
        </Alert>
      ) : null}
    </Box>
  );
}
