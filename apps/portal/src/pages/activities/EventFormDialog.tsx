/**
 * Schedule or change one activity event (US-03.3, BP-ACTIVITY-EVENT-SCHEDULE-001).
 * Rendered only when the caller already holds ACTIVITY_EVENT_SCHEDULE in the
 * enabled set (INV-TRUTH-003). Scheduling enrols nobody, authorizes no
 * transport, collects no media consent and publishes nothing; the dialog says
 * so. A change sends `base_version`; a 409 STALE_BASE_VERSION is handed to the
 * conflict dialog with the unsent draft.
 *
 * OPEN QUESTION: the spec stores times in the school timezone resolved once
 * server-side (INV-TIME-003) but names no client-readable school timezone, so
 * the inputs are read in the browser's local time and sent as ISO-8601 UTC.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  changeEvent,
  hasErrorCode,
  readActivityError,
  scheduleEvent,
  type ActivityEventRow,
} from './activitiesApi';
import { useSingleFlightIntent } from './ActivityPanelStates';
import type { EventConflict } from './EventConflictDialog';

export interface EventDraft {
  starts_at: string;
  ends_at: string;
  location: string;
}

interface Props {
  open: boolean;
  activityId: string | null;
  /** Present when changing an existing event. */
  event: ActivityEventRow | null;
  initialDraft?: EventDraft | null;
  onClose: () => void;
  onSaved: () => void;
  onConflict: (conflict: Omit<EventConflict, 'saved'>) => void;
}

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return '';
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function toIso(local: string): string {
  const value = new Date(local);
  return Number.isNaN(value.getTime()) ? '' : value.toISOString();
}

export function draftFromEvent(event: ActivityEventRow | null): EventDraft {
  return {
    starts_at: toLocalInput(event?.starts_at),
    ends_at: toLocalInput(event?.ends_at),
    location: event?.location ?? '',
  };
}

export default function EventFormDialog(props: Props) {
  const { open, activityId, event, initialDraft, onClose, onSaved, onConflict } = props;
  const [draft, setDraft] = useState<EventDraft>(() => initialDraft ?? draftFromEvent(event));
  const [error, setError] = useState<string | null>(null);
  const flight = useSingleFlightIntent();

  useEffect(() => {
    if (open) {
      setDraft(initialDraft ?? draftFromEvent(event));
      setError(null);
      flight.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id, event?.current_version]);

  const update = (field: keyof EventDraft) => (value: string) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    flight.reset();
  };

  const startsIso = toIso(draft.starts_at);
  const endsIso = toIso(draft.ends_at);
  const invalidWindow = !startsIso || !endsIso || endsIso <= startsIso;

  const submit = async () => {
    if (invalidWindow) return;
    setError(null);
    const body = {
      starts_at: startsIso,
      ends_at: endsIso,
      location: draft.location.trim() || undefined,
    };
    try {
      const saved = await flight.run((intent_id) =>
        event
          ? changeEvent(event.id, { ...body, intent_id, base_version: event.current_version })
          : scheduleEvent(activityId as string, { ...body, intent_id }),
      );
      if (saved !== undefined) onSaved();
    } catch (failure) {
      if (event && hasErrorCode(failure, 'STALE_BASE_VERSION')) {
        onConflict({ mine: { ...body, base_version: event.current_version } });
        return;
      }
      const { message } = readActivityError(failure);
      setError(
        message ??
          'The schedule was not confirmed. Check your connection and try again; retrying will not create a duplicate.',
      );
    }
  };

  const title = event ? `Change event (version ${event.current_version})` : 'Schedule an event';
  return (
    <Dialog open={open} onClose={flight.pending ? undefined : onClose} aria-labelledby="event-form-title">
      <DialogTitle id="event-form-title">{title}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          Saving a schedule does not enrol learners, arrange transport, collect media consent or
          publish anyone&apos;s name. Notifications, if any, are sent separately.
        </DialogContentText>
        <Stack spacing={2}>
          <TextField
            label="Starts"
            type="datetime-local"
            required
            value={draft.starts_at}
            onChange={(e) => update('starts_at')(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Ends"
            type="datetime-local"
            required
            value={draft.ends_at}
            onChange={(e) => update('ends_at')(e.target.value)}
            error={Boolean(draft.ends_at) && invalidWindow}
            helperText={Boolean(draft.ends_at) && invalidWindow ? 'The end must be after the start.' : ' '}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Location (optional)"
            value={draft.location}
            onChange={(e) => update('location')(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={flight.pending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => void submit()}
          disabled={invalidWindow || flight.pending || (!event && !activityId)}
        >
          {flight.pending ? 'Saving...' : 'Save schedule'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
