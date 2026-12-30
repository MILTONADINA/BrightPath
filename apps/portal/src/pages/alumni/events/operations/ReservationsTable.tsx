/**
 * US-46.4 / US-46.6: server-paged reservations with lifecycle chips, each
 * guest as its own row with its own cancel, and a history drawer. Cancelling
 * appends a transition (nothing is overwritten); cancelling one guest
 * releases exactly that guest's place. There is no guest-count control.
 */
import { Fragment, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import {
  useAlumniEventReservations,
  useCancelAlumniGuest,
  useCancelAlumniReservation,
} from '@/hooks/useAlumniEventOperations';
import { KeysetPager } from './KeysetPager';
import { useKeysetCursor } from './KeysetPager.helpers';
import { classifyAlumniError } from './operation-state';
import { EmptyState, LoadingState, OperationNotice, ReservationStateChip, ShortId } from './OperationsUi';
import { TARGET_SX } from './OperationsUi.helpers';
import { ReservationHistoryDrawer } from './ReservationHistoryDrawer';

const CANCELLABLE = new Set(['requested', 'capacity_held', 'registered', 'waitlisted']);
const GUEST_CANCELLABLE = new Set(['reserved', 'requested', 'capacity_held', 'registered', 'waitlisted']);

type Pending =
  | { kind: 'reservation'; reservationId: string }
  | { kind: 'guest'; reservationId: string; guestId: string; name: string };

export function ReservationsTable({ eventId }: { eventId: string }) {
  const pager = useKeysetCursor();
  const page = useAlumniEventReservations(eventId, pager.cursor);
  const cancel = useCancelAlumniReservation(eventId);
  const cancelGuest = useCancelAlumniGuest(eventId);
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Pending | null>(null);
  const [last, setLast] = useState<Pending | null>(null);

  const execute = async (target: Pending) => {
    setLast(target);
    if (target.kind === 'reservation') {
      cancelGuest.reset();
      await cancel.run({ reservationId: target.reservationId });
    } else {
      cancel.reset();
      await cancelGuest.run({ reservationId: target.reservationId, guestId: target.guestId });
    }
  };
  const writeError = cancel.error ?? cancelGuest.error;
  const busy = cancel.isPending || cancelGuest.isPending;

  if (page.isLoading) return <LoadingState label="Loading registrations" />;
  if (page.error) {
    return <OperationNotice error={classifyAlumniError(page.error)} onRetry={() => void page.refetch()} />;
  }
  const items = page.data?.items ?? [];

  return (
    <Box>
      {writeError && (
        <Box sx={{ mb: 2 }}>
          <OperationNotice error={writeError} onCheckStatus={last ? () => void execute(last) : undefined} />
        </Box>
      )}
      {items.length === 0 ? (
        <EmptyState
          title={pager.page > 1 ? 'No more registrations' : 'No registrations yet'}
          cause="The server holds no reservation for this event on this page."
        />
      ) : (
        <Table size="small" aria-label="Registrations">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Participant</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col">Event version</TableCell>
              <TableCell scope="col">Received (school time)</TableCell>
              <TableCell scope="col">Receipt</TableCell>
              <TableCell scope="col" align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((row) => (
              <Fragment key={row.reservation_id}>
                <TableRow data-testid="alumni-reservation-row">
                  <TableCell><ShortId id={row.alumni_id} prefix="Alumnus" /></TableCell>
                  <TableCell><ReservationStateChip state={row.state} /></TableCell>
                  <TableCell>{row.event_version}</TableCell>
                  <TableCell>{row.received_local}</TableCell>
                  <TableCell><ShortId id={row.receipt_id} /></TableCell>
                  <TableCell align="right">
                    <Button onClick={() => setHistoryFor(row.reservation_id)} sx={TARGET_SX}>History</Button>
                    {CANCELLABLE.has(row.state) && (
                      <Button
                        color="warning"
                        disabled={busy}
                        onClick={() => setConfirm({ kind: 'reservation', reservationId: row.reservation_id })}
                        sx={TARGET_SX}
                      >
                        Cancel reservation
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
                {row.guests.map((guest) => (
                  <TableRow key={guest.id} data-testid="alumni-guest-row">
                    <TableCell sx={{ pl: 6 }}>{`Guest: ${guest.display_name}`}</TableCell>
                    <TableCell><ReservationStateChip state={guest.state} /></TableCell>
                    <TableCell colSpan={3}>One capacity unit</TableCell>
                    <TableCell align="right">
                      {GUEST_CANCELLABLE.has(guest.state) && (
                        <Button
                          color="warning"
                          disabled={busy}
                          aria-label={`Cancel guest ${guest.display_name}`}
                          onClick={() =>
                            setConfirm({ kind: 'guest', reservationId: row.reservation_id, guestId: guest.id, name: guest.display_name })
                          }
                          sx={TARGET_SX}
                        >
                          Cancel guest
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      )}
      <KeysetPager page={pager.page} nextCursor={page.data?.next_cursor} onNext={pager.next} onPrev={pager.prev} label="Registrations" />
      <ReservationHistoryDrawer eventId={eventId} reservationId={historyFor} onClose={() => setHistoryFor(null)} />
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} aria-labelledby="alumni-cancel-title">
        <DialogTitle id="alumni-cancel-title">
          {confirm?.kind === 'guest' ? `Cancel guest ${confirm.name}?` : 'Cancel this reservation?'}
        </DialogTitle>
        <DialogContent>
          {confirm?.kind === 'guest'
            ? 'Only this guest is cancelled and exactly one place is released. The history is kept.'
            : 'The reservation and its guests are cancelled. The history is kept; nothing is deleted.'}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)} sx={TARGET_SX}>Keep</Button>
          <Button
            color="warning"
            variant="contained"
            sx={TARGET_SX}
            onClick={() => {
              const target = confirm;
              setConfirm(null);
              if (target) void execute(target);
            }}
          >
            Confirm cancel
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
