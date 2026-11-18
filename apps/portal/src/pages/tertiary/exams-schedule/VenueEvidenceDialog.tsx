/**
 * Records one piece of venue evidence with an explicit validity window
 * (US-87.4). Evidence is never deleted; it can only be withdrawn.
 */
import { useEffect, useState } from 'react';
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
  VENUE_EVIDENCE_KINDS,
  evidenceLabel,
  recordVenueEvidence,
  type ExamVenueRow,
  type VenueEvidenceKind,
  type VenueEvidenceRow,
} from '@/lib/api/tertiary-exams-schedule';
import { ErrorPanel } from './shared/ScheduleStates';
import { useIntentMutation } from './shared/useIntentMutation';
import { useOnline } from './shared/useOnline';

interface Props {
  venue: ExamVenueRow | null;
  venuesKey: readonly unknown[];
  onClose: () => void;
  onRecorded: (venueId: string, row: VenueEvidenceRow) => void;
}

function toIso(local: string): string | null {
  if (!local) return null;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function VenueEvidenceDialog({ venue, venuesKey, onClose, onRecorded }: Props) {
  const online = useOnline();
  const [kind, setKind] = useState<VenueEvidenceKind>('safety_inspection');
  const [ref, setRef] = useState('');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const record = useIntentMutation(
    (vars: { venueId: string; from: string; until: string }, intentId: string) =>
      recordVenueEvidence(
        vars.venueId,
        { evidence_kind: kind, evidence_ref: ref.trim(), valid_from: vars.from, valid_until: vars.until },
        intentId,
      ),
    [venuesKey as unknown[]],
  );
  const { startNewIntent } = record;
  const venueId = venue?.id ?? null;

  useEffect(() => {
    if (venueId) {
      startNewIntent();
      setRef('');
      setFrom('');
      setUntil('');
    }
  }, [venueId, startNewIntent]);

  const fromIso = toIso(from);
  const untilIso = toIso(until);
  const windowValid = Boolean(fromIso && untilIso && untilIso > fromIso);
  const canSubmit = online && venue && ref.trim() && windowValid && !record.isPending;

  return (
    <Dialog open={Boolean(venue)} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="evidence-dialog-title">
      <DialogTitle id="evidence-dialog-title">Record evidence for {venue?.venue_name}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField select label="Evidence kind" value={kind} onChange={(e) => setKind(e.target.value as VenueEvidenceKind)}>
            {VENUE_EVIDENCE_KINDS.map((k) => (
              <MenuItem key={k} value={k}>
                {evidenceLabel(k)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Inspection or certificate reference"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            inputProps={{ maxLength: 200 }}
          />
          <TextField
            label="Valid from"
            type="datetime-local"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label="Valid until (not included)"
            type="datetime-local"
            value={until}
            onChange={(e) => setUntil(e.target.value)}
            InputLabelProps={{ shrink: true }}
            error={Boolean(from && until) && !windowValid}
            helperText={Boolean(from && until) && !windowValid ? 'Must be after the start.' : ' '}
          />
          <Typography variant="body2" color="text.secondary">
            Capacity alone never makes a venue schedulable. Every required kind
            of evidence must be current for the whole exam interval.
          </Typography>
          {record.error ? <ErrorPanel error={record.error} context="venue evidence" /> : null}
          {record.isSuccess ? <Typography role="status">Evidence recorded.</Typography> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{record.isSuccess ? 'Close' : 'Cancel'}</Button>
        {!record.isSuccess ? (
          <Button
            variant="contained"
            disabled={!canSubmit}
            onClick={() =>
              venue &&
              fromIso &&
              untilIso &&
              record.mutate(
                { venueId: venue.id, from: fromIso, until: untilIso },
                { onSuccess: (row) => onRecorded(venue.id, row) },
              )
            }
          >
            {record.isPending ? 'Saving...' : 'Record evidence'}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
