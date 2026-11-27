/**
 * Exact per-candidate seat reservations for one slot (US-87.5). The
 * allocated count is a projection of these rows, never the authority.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  listExamRegistrations,
  listSeats,
  reserveSeat,
  toScheduleApiError,
} from '@/lib/api/tertiary-exams-schedule';
import { EmptyMessage, ErrorPanel, LoadingRows } from './shared/ScheduleStates';
import { useIntentMutation } from './shared/useIntentMutation';
import { usePagedRows } from './shared/usePagedRows';
import { useOnline } from './shared/useOnline';
import { shortId } from './timetable-format';

const KEY = 'tertiary-exams-schedule';

export function SeatReservationsPanel({ periodId, slotId }: { periodId: string; slotId: string }) {
  const online = useOnline();
  const seatsKey = [KEY, 'seats', slotId];
  const seats = useQuery({ queryKey: seatsKey, queryFn: () => listSeats(slotId) });
  const registrations = useQuery({
    queryKey: [KEY, 'registrations', periodId],
    queryFn: () => listExamRegistrations(periodId),
  });
  const [registrationId, setRegistrationId] = useState('');
  const [seatNumber, setSeatNumber] = useState('');
  const reserve = useIntentMutation(
    (vars: { registrationId: string; seat: number }, intentId: string) =>
      reserveSeat(slotId, vars.registrationId, vars.seat, intentId),
    [seatsKey],
  );
  const rows = [...(seats.data?.seats ?? [])].sort((a, b) => a.seat_number - b.seat_number);
  const { visible, pager } = usePagedRows(rows);
  const seat = Number(seatNumber);
  const seatValid = Number.isInteger(seat) && seat >= 1 && seat <= 10000;
  const conflict = reserve.error && toScheduleApiError(reserve.error).kind === 'conflict';

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Seat reservations
      </Typography>
      {seats.isLoading ? (
        <LoadingRows label="Loading seat reservations" />
      ) : seats.error ? (
        <ErrorPanel error={seats.error} context="seat reservations" onRetry={() => { void seats.refetch(); }} />
      ) : (
        <>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Candidates seated (projection of the reservations below): {seats.data?.students_allocated ?? 0}
          </Typography>
          {rows.length === 0 ? (
            <EmptyMessage>No seats are reserved for this slot.</EmptyMessage>
          ) : (
            <>
              <Table size="small" aria-label="Seat reservations">
                <TableHead>
                  <TableRow>
                    <TableCell scope="col">Seat</TableCell>
                    <TableCell scope="col">Registration</TableCell>
                    <TableCell scope="col">Reserved</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visible.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.seat_number}</TableCell>
                      <TableCell>{shortId(r.registration_id)}</TableCell>
                      <TableCell>{new Date(r.created_at).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {pager}
            </>
          )}
        </>
      )}

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mt: 2 }} alignItems={{ md: 'flex-start' }}>
        <TextField
          select
          size="small"
          label="Approved registration"
          value={registrationId}
          onChange={(e) => {
            reserve.startNewIntent();
            setRegistrationId(e.target.value);
          }}
          sx={{ minWidth: 260 }}
          helperText={registrations.error ? 'Registrations could not be loaded.' : ' '}
        >
          {(registrations.data ?? []).map((r) => (
            <MenuItem key={r.id} value={r.id}>
              {shortId(r.id)} {r.status ? `(${r.status})` : ''}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          label="Seat number"
          type="number"
          value={seatNumber}
          onChange={(e) => {
            reserve.startNewIntent();
            setSeatNumber(e.target.value);
          }}
          inputProps={{ min: 1, max: 10000 }}
          error={seatNumber !== '' && !seatValid}
          helperText="Within the venue capacity"
        />
        <Button
          variant="contained"
          disabled={!online || !registrationId || !seatValid || reserve.isPending}
          onClick={() => reserve.mutate({ registrationId, seat })}
        >
          {reserve.isPending ? 'Reserving...' : 'Reserve seat'}
        </Button>
      </Stack>
      {reserve.isSuccess ? <Typography role="status">Seat reserved.</Typography> : null}
      {reserve.error ? <ErrorPanel error={reserve.error} context="seat reservation" /> : null}
      {conflict ? (
        <Typography variant="body2" sx={{ mt: 1 }}>
          The reservation was refused: the seat may already be taken, the
          candidate may already hold a seat, the seat may be outside the venue
          capacity, or the slot is not ready for seating. No seat was assigned.
        </Typography>
      ) : null}
    </Paper>
  );
}
