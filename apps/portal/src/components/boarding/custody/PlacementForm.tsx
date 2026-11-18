/**
 * Placement form (US-06.2, FR-002). One reviewed placement per attempt: the
 * intent is generated once per payload and reused on a retry after a lost
 * answer. Refusals are mapped by code. Online only; nothing is saved locally.
 */
import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  usePlaceLearner,
  usePlacementLearnerSearch,
  usePlacementRooms,
} from '@/hooks/useBoarding/use-placements';
import {
  roomHasFreeBed,
  type PlaceLearnerInput,
  type PlacementLearnerOption,
} from '@/lib/api/boarding/placements';
import { msg } from './custody-messages';
import { classifyCustodyError } from './custody-request';
import { placementRefusal } from './placement-refusals';
import { useAttemptIntent } from './use-attempt-intent';
import {
  CustodyDenied,
  CustodyEmpty,
  CustodyLoading,
  CustodyReadFailure,
  CustodyUnavailable,
  NotConfirmedAlert,
} from './CustodyStates';
import { PlacementRoomList } from './PlacementRoomList';
import { PlacementConflictDialog } from './PlacementConflictDialog';

type Outcome =
  | { type: 'idle' }
  | { type: 'success' }
  | { type: 'not_confirmed' }
  | { type: 'denied' }
  | { type: 'unavailable' }
  | { type: 'inline'; message: string; code: string | null };

function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function PlacementForm({ dormitoryId, online }: { dormitoryId: string; online: boolean }) {
  const rooms = usePlacementRooms(dormitoryId);
  const place = usePlaceLearner();
  const attempt = useAttemptIntent();
  const [roomId, setRoomId] = useState('');
  const [learner, setLearner] = useState<PlacementLearnerOption | null>(null);
  const [learnerInput, setLearnerInput] = useState('');
  const [bed, setBed] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [reason, setReason] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [outcome, setOutcome] = useState<Outcome>({ type: 'idle' });
  const [conflict, setConflict] = useState<string | null>(null);
  const learners = usePlacementLearnerSearch(learnerInput);

  const input: PlaceLearnerInput | null = useMemo(() => {
    if (!roomId || !learner || !bed.trim() || !startDate || !reason.trim()) return null;
    return {
      learner_id: learner.id,
      room_id: roomId,
      bed_number: bed.trim(),
      start_date: startDate,
      reason: reason.trim(),
      ...(reviewNote.trim() ? { review_note: reviewNote.trim() } : {}),
    };
  }, [roomId, learner, bed, startDate, reason, reviewNote]);

  if (rooms.isLoading) return <CustodyLoading />;
  if (rooms.error) return <CustodyReadFailure error={rooms.error} onRetry={() => void rooms.refetch()} />;
  const roomList = rooms.data ?? [];
  if (!roomList.some(roomHasFreeBed)) return <CustodyEmpty text={msg('placement.noFreeBed')} />;

  const submit = () => {
    if (!input || !online || place.isPending) return;
    const intent = attempt.intentFor(JSON.stringify(input));
    setOutcome({ type: 'idle' });
    place.mutate(
      { input, intent },
      {
        onSuccess: () => {
          attempt.clear();
          setOutcome({ type: 'success' });
          setLearner(null);
          setLearnerInput('');
          setBed('');
          setReason('');
          setReviewNote('');
        },
        onError: (error) => {
          const { kind, code } = classifyCustodyError(error);
          if (kind === 'not_confirmed') {
            setOutcome({ type: 'not_confirmed' });
            return;
          }
          attempt.clear();
          if (kind === 'denied' || kind === 'unavailable') {
            setOutcome({ type: kind });
            return;
          }
          const refusal = placementRefusal(code);
          if (refusal.kind === 'conflict') setConflict(refusal.message);
          else setOutcome({ type: 'inline', message: refusal.message, code: refusal.code });
        },
      },
    );
  };

  return (
    <Stack
      component="form"
      spacing={2}
      noValidate
      aria-label={msg('placement.title')}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <PlacementRoomList rooms={roomList} value={roomId} onChange={setRoomId} />
      <Autocomplete
        options={learners.data ?? []}
        value={learner}
        onChange={(_event, option) => setLearner(option)}
        inputValue={learnerInput}
        onInputChange={(_event, value) => setLearnerInput(value)}
        filterOptions={(options) => options}
        getOptionLabel={(option) => option.label}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        loading={learners.isFetching}
        renderInput={(params) => (
          <TextField {...params} required label={msg('placement.learner')} helperText={msg('placement.learnerSearch')} />
        )}
      />
      <TextField
        required
        label={msg('placement.bed')}
        value={bed}
        onChange={(event) => setBed(event.target.value)}
        slotProps={{ htmlInput: { maxLength: 50 } }}
      />
      <TextField
        required
        type="date"
        label={msg('placement.startDate')}
        value={startDate}
        onChange={(event) => setStartDate(event.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        required
        multiline
        minRows={2}
        label={msg('placement.reason')}
        helperText={msg('placement.reasonHelp')}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
      <TextField
        multiline
        minRows={2}
        label={msg('placement.reviewNote')}
        helperText={msg('placement.reasonHelp')}
        value={reviewNote}
        onChange={(event) => setReviewNote(event.target.value)}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
      <Typography variant="body2" color="text.secondary">
        {msg('placement.eligibility')}
      </Typography>
      <div aria-live="polite">
        {outcome.type === 'success' ? <Alert severity="success">{msg('placement.success')}</Alert> : null}
        {outcome.type === 'not_confirmed' ? (
          <NotConfirmedAlert onRetry={submit} disabled={!online || place.isPending} />
        ) : null}
        {outcome.type === 'denied' ? <CustodyDenied /> : null}
        {outcome.type === 'unavailable' ? <CustodyUnavailable /> : null}
        {outcome.type === 'inline' ? (
          <Alert severity="error" role="alert" data-testid="placement-refusal">
            {outcome.message}
          </Alert>
        ) : null}
      </div>
      <Button
        type="submit"
        variant="contained"
        disabled={!input || !online || place.isPending}
        sx={{ minHeight: 48, alignSelf: 'flex-start' }}
      >
        {msg('placement.submit')}
      </Button>
      <PlacementConflictDialog
        message={conflict}
        onClose={() => {
          setConflict(null);
          setRoomId('');
          setBed('');
        }}
      />
    </Stack>
  );
}
