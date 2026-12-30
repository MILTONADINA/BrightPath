/**
 * Record one private result for one event (US-03.4). Rendered only when
 * ACTIVITY_RESULT_RECORD is enabled (INV-TRUTH-003). Recording creates no
 * public recognition and no merit or conduct label (FR-004); the form asks
 * for an attributable source. Single-flight with a stable intent (INV-CONC-010).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { hasErrorCode, readActivityError, recordResult } from './activitiesApi';
import { useSingleFlightIntent } from './ActivityPanelStates.helpers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Props {
  eventId: string;
  onRecorded: () => void;
}

export default function ResultRecordForm({ eventId, onRecorded }: Props) {
  const flight = useSingleFlightIntent();
  const [participationId, setParticipationId] = useState('');
  const [value, setValue] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [error, setError] = useState<string | null>(null);

  const edit = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    flight.reset();
  };
  const ready = UUID.test(participationId.trim()) && value.trim() !== '' && sourceRef.trim() !== '';

  const submit = async () => {
    if (!ready) return;
    setError(null);
    try {
      const done = await flight.run((intent_id) =>
        recordResult(eventId, {
          participation_id: participationId.trim(),
          value: value.trim(),
          source_ref: sourceRef.trim(),
          intent_id,
        }),
      );
      if (done !== undefined) {
        setParticipationId('');
        setValue('');
        setSourceRef('');
        onRecorded();
      }
    } catch (failure) {
      if (hasErrorCode(failure, 'NOT_PARTICIPANT')) {
        setError('This learner has no participation in this activity, so no result was recorded.');
      } else {
        setError(readActivityError(failure).message ?? 'The result was not confirmed. Try again.');
      }
    }
  };

  return (
    <Box component="form" aria-label="Record a result"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}
    >
      <TextField label="Participation ID" size="small" required value={participationId}
        onChange={(e) => edit(setParticipationId)(e.target.value)} sx={{ minWidth: 280 }} />
      <TextField label="Result" size="small" required value={value}
        onChange={(e) => edit(setValue)(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 500 } }} />
      <TextField label="Source" size="small" required value={sourceRef}
        onChange={(e) => edit(setSourceRef)(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 255 } }} />
      <Button type="submit" variant="contained" disabled={!ready || flight.pending}>
        {flight.pending ? 'Recording...' : 'Record result'}
      </Button>
      {error ? <Alert severity="error" sx={{ flexBasis: '100%' }}>{error}</Alert> : null}
    </Box>
  );
}
