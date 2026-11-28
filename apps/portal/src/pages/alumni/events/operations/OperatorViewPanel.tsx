/**
 * US-46.7 operator view: the minimum projection only. Counts come from the
 * server (capacity units are consumed per participant, guests included); fee
 * clearance is shown exactly as the backend read it from the finance
 * authority (an unreconciled link is "unknown", never "cleared"; absent means
 * the caller has no finance read permission); accommodations show the
 * operational adjustment only, never the protected basis.
 */
import { useState, type ReactElement } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import type { AlumniFeeClearance } from '@/lib/api/alumni-event-operations';
import { useAlumniOperationsView } from '@/hooks/useAlumniEventOperations';
import { AccommodationFormDialog, RestrictedBasisDialog } from './AccommodationDialogs';
import { KeysetPager } from './KeysetPager';
import { useKeysetCursor } from './KeysetPager.helpers';
import { classifyAlumniError } from './operation-state';
import { EmptyState, LoadingState, OperationNotice, ReservationStateChip, ShortId } from './OperationsUi';
import { TARGET_SX } from './OperationsUi.helpers';

const FEE: Record<AlumniFeeClearance | 'HIDDEN', { label: string; icon: ReactElement }> = {
  CLEARED: { label: 'Fee cleared (finance)', icon: <CheckCircleIcon /> },
  NOT_CLEARED: { label: 'Fee not cleared (finance)', icon: <CancelIcon /> },
  UNKNOWN: { label: 'Fee status unknown', icon: <HelpOutlineIcon /> },
  NOT_APPLICABLE: { label: 'No fee for this event', icon: <RemoveCircleOutlineIcon /> },
  HIDDEN: { label: 'Fee status not shown to you', icon: <VisibilityOffIcon /> },
};

export function FeeClearanceChip({ value }: { value: AlumniFeeClearance | undefined }) {
  const config = FEE[value ?? 'HIDDEN'] ?? FEE.UNKNOWN;
  return <Chip size="small" variant="outlined" icon={config.icon} label={config.label} data-fee={value ?? 'HIDDEN'} />;
}

function Count({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1, minWidth: 160 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
      <Typography variant="h6" component="p">{value}</Typography>
    </Box>
  );
}

export function OperatorViewPanel({ eventId }: { eventId: string }) {
  const pager = useKeysetCursor();
  const view = useAlumniOperationsView(eventId, pager.cursor);
  const [recordFor, setRecordFor] = useState<string | null>(null);
  const [basisFor, setBasisFor] = useState<string | null>(null);

  if (view.isLoading) return <LoadingState label="Loading operator view" />;
  if (view.error) {
    return <OperationNotice error={classifyAlumniError(view.error)} onRetry={() => void view.refetch()} />;
  }
  const data = view.data;
  if (!data) return null;

  return (
    <Box>
      <Box role="region" aria-label="Capacity" aria-live="polite" sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <Count label="Capacity (policy)" value={data.capacity === null ? 'No policy set' : String(data.capacity)} />
        <Count label="Places held (participants and guests)" value={String(data.consumed_units)} />
      </Box>
      {data.over_capacity && (
        <Alert severity="warning" icon={<WarningAmberIcon />} sx={{ mb: 2 }}>
          More places are held than the current capacity. Nobody was cancelled; review these reservations.
        </Alert>
      )}
      {data.items.length === 0 ? (
        <EmptyState title="No active reservations" cause="No held, registered or waitlisted reservation is on this page." />
      ) : (
        <Table size="small" aria-label="Operator view">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Reservation</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col">Guests</TableCell>
              <TableCell scope="col">Fee</TableCell>
              <TableCell scope="col">Accommodation</TableCell>
              <TableCell scope="col" align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.items.map((row) => (
              <TableRow key={row.reservation_id} data-testid="alumni-operator-row">
                <TableCell><ShortId id={row.reservation_id} /></TableCell>
                <TableCell><ReservationStateChip state={row.state} /></TableCell>
                <TableCell>{row.guest_count}</TableCell>
                <TableCell><FeeClearanceChip value={row.fee_clearance} /></TableCell>
                <TableCell>
                  {row.accommodations.length === 0
                    ? 'None recorded'
                    : row.accommodations.map((a) => (
                        <Typography key={a.id} variant="body2">{a.operational_adjustment}</Typography>
                      ))}
                </TableCell>
                <TableCell align="right">
                  <Button onClick={() => setRecordFor(row.reservation_id)} sx={TARGET_SX}>Record accommodation</Button>
                  {row.accommodations.length > 0 && (
                    <Button onClick={() => setBasisFor(row.reservation_id)} sx={TARGET_SX}>Restricted details</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <KeysetPager page={pager.page} nextCursor={data.next_cursor} onNext={pager.next} onPrev={pager.prev} label="Operator view" />
      <AccommodationFormDialog eventId={eventId} reservationId={recordFor} onClose={() => setRecordFor(null)} />
      <RestrictedBasisDialog eventId={eventId} reservationId={basisFor} onClose={() => setBasisFor(null)} />
    </Box>
  );
}
