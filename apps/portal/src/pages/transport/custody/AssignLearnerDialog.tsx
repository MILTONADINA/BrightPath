/**
 * US-38.3 (BP-TRANSPORT-ASSIGN-001): assign one learner to a trip seat.
 *
 * The server decides capacity, vehicle records, custody and consent in one
 * serializable transaction. The portal sends one intent id per submission
 * (reused on retry, so a lost response replays the first result), shows a
 * domain refusal as an explicit "Not assigned" message from its error code —
 * never as success and never naming another learner — and never shows more
 * assigned seats than the vehicle has.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { fetchTodayTrips, fetchVehicle } from '@/lib/api/transport/vehicles';
import { fetchStudentsBasicList } from '@/lib/api/students/core';
import { classifyTransportFailure } from '@/lib/api/transport/custody-records';
import {
  ASSIGNMENT_REFUSAL_TEXT,
  assignLearnerToTripSeat,
  fetchTransportTripManifest,
} from '@/lib/api/transport/custody-actions';
import { TransportManualProcedureNotice } from './TransportManualProcedureNotice';

export interface AssignLearnerDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Seats shown never exceed the vehicle capacity, whatever the count says. */
export function seatsText(assigned: number | undefined, capacity: number | undefined): string | null {
  if (typeof capacity !== 'number' || !Number.isFinite(capacity) || capacity < 0) return null;
  const shown = Math.min(Math.max(0, assigned ?? 0), capacity);
  return `${shown} of ${capacity} seats assigned`;
}

export function AssignLearnerDialog({ open, onClose }: AssignLearnerDialogProps) {
  const queryClient = useQueryClient();
  const [tripId, setTripId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [consentRef, setConsentRef] = useState('');
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const [confirmed, setConfirmed] = useState(false);
  const resetIntent = () => { setIntentId(crypto.randomUUID()); setConfirmed(false); };

  const trips = useQuery({ queryKey: ['transport', 'today-trips'], queryFn: () => fetchTodayTrips(), enabled: open });
  const learners = useQuery({ queryKey: ['transport', 'assignable-learners'], queryFn: () => fetchStudentsBasicList(), enabled: open });
  const trip = trips.data?.find((t) => t.id === tripId);
  const vehicle = useQuery({
    queryKey: ['transport', 'vehicle', trip?.vehicle_id],
    queryFn: () => fetchVehicle(trip!.vehicle_id),
    enabled: open && !!trip?.vehicle_id,
  });
  const manifestKey = ['transport', 'manifest', tripId];
  const manifest = useQuery({ queryKey: manifestKey, queryFn: () => fetchTransportTripManifest(tripId), enabled: open && !!tripId });

  const assign = useMutation({
    mutationFn: () => assignLearnerToTripSeat({ studentId, tripId, consentRef, intentId }),
    onSuccess: async (result) => {
      setConfirmed(result.assignment?.status === 'assigned');
      setIntentId(crypto.randomUUID());
      await queryClient.invalidateQueries({ queryKey: manifestKey });
    },
  });

  const failure = assign.error ? classifyTransportFailure(assign.error) : null;
  const refusalText = failure?.kind === 'refused'
    ? (ASSIGNMENT_REFUSAL_TEXT[failure.code] ?? `Not assigned (${failure.code}).`)
    : null;
  const canAssign = !!tripId && !!studentId && consentRef.trim().length > 0 && consentRef.length <= 100 && !assign.isPending;
  const seats = seatsText(manifest.data?.counts.total, vehicle.data?.capacity);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="assign-learner-title">
      <DialogTitle id="assign-learner-title">Assign a learner to a trip</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {(trips.isLoading || learners.isLoading) && <CircularProgress aria-label="Loading trips and learners" />}
          {(trips.error || learners.error) && <TransportManualProcedureNotice />}
          <TextField
            select
            label="Trip"
            value={tripId}
            onChange={(e) => { setTripId(e.target.value); resetIntent(); assign.reset(); }}
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
          >
            <option value="">Choose a trip</option>
            {(trips.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {[t.trip_date?.slice(0, 10), t.departure_time, t.purpose].filter(Boolean).join(' ')}
              </option>
            ))}
          </TextField>
          {seats && <Typography variant="body2" data-testid="assign-seats">{seats}</Typography>}
          <TextField
            select
            label="Learner"
            value={studentId}
            onChange={(e) => { setStudentId(e.target.value); resetIntent(); assign.reset(); }}
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
          >
            <option value="">Choose a learner</option>
            {(learners.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>{`${s.full_name} (${s.admission_number})`}</option>
            ))}
          </TextField>
          <TextField
            label="Consent reference"
            helperText="Reference to the guardian transport consent on record"
            value={consentRef}
            onChange={(e) => { setConsentRef(e.target.value); resetIntent(); }}
            inputProps={{ maxLength: 100 }}
          />
          {confirmed && !assign.error && (
            <Alert severity="success" data-testid="assignment-confirmed">
              Seat assigned. An assignment is not boarding; the driver records boarding on the trip.
            </Alert>
          )}
          {refusalText && (
            <Alert severity="error" role="alert" data-testid="assignment-refusal">{refusalText}</Alert>
          )}
          {failure?.kind === 'unconfirmed' && (
            <TransportManualProcedureNotice detail="The assignment was not confirmed. Retry to confirm." />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={() => assign.mutate()} disabled={!canAssign}>
          {assign.isPending ? 'Assigning…' : 'Assign seat'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default AssignLearnerDialog;
