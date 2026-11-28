/**
 * US-46.4: the append-only transition history of one reservation. Every
 * transition keeps its receipt, operation identity, school-local time and the
 * event version; cancellations and re-registrations are never overwritten.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { useAlumniReservationTransitions } from '@/hooks/useAlumniEventOperations';
import { classifyAlumniError } from './operation-state';
import { EmptyState, LoadingState, OperationNotice, ReservationStateChip, ShortId } from './OperationsUi';
import { TARGET_SX } from './OperationsUi.helpers';

const KIND_LABEL: Record<string, string> = {
  TRANSITION: 'Change',
  VERSION_CARRIED: 'Carried to a new event version',
  LEGACY: 'Rebuilt from legacy record',
};

export function ReservationHistoryDrawer({
  eventId,
  reservationId,
  onClose,
}: {
  eventId: string;
  reservationId: string | null;
  onClose: () => void;
}) {
  const history = useAlumniReservationTransitions(eventId, reservationId);
  const titleId = 'alumni-reservation-history-title';
  return (
    <Drawer anchor="right" open={!!reservationId} onClose={onClose} PaperProps={{ role: 'dialog', 'aria-labelledby': titleId }}>
      <Box sx={{ width: { xs: '100vw', sm: 440 }, p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography id={titleId} component="h2" variant="h6">Reservation history</Typography>
          <Button onClick={onClose} sx={TARGET_SX}>Close</Button>
        </Box>
        {reservationId && (
          <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
            <ShortId id={reservationId} prefix="Reservation" />
          </Typography>
        )}
        {history.isLoading && <LoadingState label="Loading history" />}
        {history.error && (
          <OperationNotice error={classifyAlumniError(history.error)} onRetry={() => void history.refetch()} />
        )}
        {history.data && history.data.items.length === 0 && (
          <EmptyState title="No transitions" cause="The server returned no history for this reservation." />
        )}
        {history.data && history.data.items.length > 0 && (
          <List aria-label="Transitions, oldest first">
            {history.data.items.map((t) => (
              <ListItem key={t.transition_id} divider sx={{ display: 'block' }} data-testid="alumni-transition">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  {t.from_state ? <ReservationStateChip state={t.from_state} /> : <Typography variant="body2">Start</Typography>}
                  <ArrowForwardIcon fontSize="small" aria-label="to" />
                  <ReservationStateChip state={t.to_state} />
                  {t.guest_id && <Typography variant="body2"><ShortId id={t.guest_id} prefix="Guest" /></Typography>}
                </Box>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {`${KIND_LABEL[t.kind] ?? t.kind} · ${t.occurred_local} (school time) · event version ${t.event_version}`}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Receipt <ShortId id={t.receipt_id} />
                </Typography>
              </ListItem>
            ))}
          </List>
        )}
      </Box>
    </Drawer>
  );
}
