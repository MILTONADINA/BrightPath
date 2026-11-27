/**
 * Manual time entry and correction (FR-005, US-43.3). Records the source and
 * reason, the clock direction and time, and the time uncertainty. Who entered
 * it is derived by the server from the session; it is not a form field.
 *
 * Idempotency: the intent survives only a no-answer failure with an unchanged
 * body, so "Try again" replays the same intent and is never applied twice.
 * A changed body or any answered failure gets a fresh intent.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  WORK_LEAVE_ENTRY_REASON_MAX,
  newWorkLeaveIntentId,
  recordWorkLeaveManualEntry,
  type WorkLeaveClockDirection,
  type WorkLeaveManualEntryInput,
  type WorkLeaveObservation,
} from '@/lib/api/work-leave/time';
import ObservationHistory from './ObservationHistory';
import { TimeInlineError } from './TimeStatus';
import { TARGET_SX, TIMEZONE_COPY, UNCERTAINTY_OPTIONS, classifyTimeError, isTimeDenied, type TimeError } from './timeCopy';

interface ManualEntryDialogProps {
  open: boolean;
  staffId: string;
  workDate: string;
  /** The latest version being corrected, or null for a new entry. */
  correcting: WorkLeaveObservation | null;
  /** The day's observations, shown as correction history. */
  dayObservations: readonly WorkLeaveObservation[];
  online: boolean;
  /** `unconfirmed` is true when a save got no answer, so the page reloads to check. */
  onClose: (unconfirmed: boolean) => void;
  onSaved: () => void;
  /** Called on a stale correction so the page reloads the day. */
  onConflict: () => void;
  onDenied: (error: TimeError) => void;
}

function toInstant(workDate: string, time: string): string | null {
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const t = new Date(`${workDate}T${time}:00`);
  return Number.isFinite(t.getTime()) ? t.toISOString() : null;
}

function localTime(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function ManualEntryDialog(props: ManualEntryDialogProps) {
  const { open, staffId, workDate, correcting, dayObservations, online, onClose, onSaved, onConflict, onDenied } = props;
  const [direction, setDirection] = useState<WorkLeaveClockDirection>('IN');
  const [time, setTime] = useState('');
  const [uncertainty, setUncertainty] = useState<number>(900);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TimeError | null>(null);
  const [pending, setPending] = useState<{ body: string; intent: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setDirection(correcting?.direction === 'OUT' ? 'OUT' : 'IN');
    setTime(correcting ? localTime(correcting.observed_at) : '');
    setUncertainty(correcting ? correcting.uncertainty_seconds : 900);
    setReason('');
    setError(null);
    setPending(null);
  }, [open, correcting]);

  const observedAt = toInstant(workDate, time);
  const trimmed = reason.trim();
  const valid = !!observedAt && trimmed.length > 0 && trimmed.length <= WORK_LEAVE_ENTRY_REASON_MAX;
  const input = useMemo<WorkLeaveManualEntryInput | null>(() => {
    if (!observedAt) return null;
    const body: WorkLeaveManualEntryInput = {
      staff_id: staffId,
      direction,
      work_date: workDate,
      observed_at: observedAt,
      uncertainty_seconds: uncertainty,
      entry_reason: trimmed,
    };
    if (correcting) body.corrects_id = correcting.id;
    return body;
  }, [staffId, direction, workDate, observedAt, uncertainty, trimmed, correcting]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || !input || busy || !online) return;
    const digest = JSON.stringify(input);
    const intent = pending && pending.body === digest ? pending.intent : newWorkLeaveIntentId();
    setBusy(true);
    setError(null);
    try {
      await recordWorkLeaveManualEntry(input, intent);
      setPending(null);
      onSaved();
    } catch (err) {
      const classified = classifyTimeError(err);
      setPending(classified.kind === 'offline' ? { body: digest, intent } : null);
      if (isTimeDenied(classified.kind)) onDenied(classified);
      else {
        setError(classified);
        if (classified.kind === 'stale') onConflict();
      }
    } finally {
      setBusy(false);
    }
  };

  const title = correcting ? 'Correct time entry' : 'Add manual entry';
  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : () => onClose(!!pending)}
      aria-labelledby="work-leave-manual-title"
      fullWidth
      maxWidth="sm"
      slotProps={{ transition: { timeout: 0 } }}
    >
      <form onSubmit={(event) => { void submit(event); }} noValidate>
        <DialogTitle id="work-leave-manual-title">{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2">
              Day: {workDate}. The original observation is never changed; this entry is kept beside it. Your name is
              recorded as the person who entered it.
            </Typography>
            {pending && error?.kind === 'offline' ? (
              <Alert severity="warning" role="alert">
                <AlertTitle>Outcome not confirmed</AlertTitle>
                We did not hear back. The entry may or may not be saved. Try again to send the same entry once, or close
                and reload the day to check.
              </Alert>
            ) : error ? (
              <TimeInlineError error={error} />
            ) : null}
            <TextField select label="Clock direction" value={direction} required
              onChange={(e) => setDirection(e.target.value === 'OUT' ? 'OUT' : 'IN')}>
              <MenuItem value="IN" sx={TARGET_SX}>Clock in</MenuItem>
              <MenuItem value="OUT" sx={TARGET_SX}>Clock out</MenuItem>
            </TextField>
            <TextField type="time" label="Time" required value={time} onChange={(e) => setTime(e.target.value)}
              helperText={TIMEZONE_COPY} error={time !== '' && !observedAt}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }} />
            <TextField select label="Time uncertainty" value={uncertainty} required
              onChange={(e) => setUncertainty(Number(e.target.value))}
              helperText="How sure you are of the time above">
              {UNCERTAINTY_OPTIONS.map((o) => (
                <MenuItem key={o.seconds} value={o.seconds} sx={TARGET_SX}>{o.label}</MenuItem>
              ))}
            </TextField>
            <TextField label="Source and reason" required multiline minRows={2} value={reason}
              onChange={(e) => setReason(e.target.value)}
              error={trimmed.length > WORK_LEAVE_ENTRY_REASON_MAX}
              helperText={`Where this time comes from (for example a paper register) and why it is entered by hand. ${trimmed.length}/${WORK_LEAVE_ENTRY_REASON_MAX}`}
              slotProps={{ htmlInput: { maxLength: WORK_LEAVE_ENTRY_REASON_MAX } }} />
            <Typography component="h3" variant="subtitle2">Correction history for this day</Typography>
            <ObservationHistory observations={dayObservations} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => onClose(!!pending)} disabled={busy} sx={TARGET_SX}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!valid || busy || !online} sx={TARGET_SX}>
            {pending ? 'Try again' : correcting ? 'Save correction' : 'Save entry'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
