/**
 * Operational accommodation projection for a slot (US-87.8). Only extra
 * time, accessible room and scribe are ever shown; no diagnosis, clinical
 * basis or decision reason reaches an invigilator roster.
 */
import { useQuery } from '@tanstack/react-query';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { adjustmentLabel, listSlotAccommodations } from '@/lib/api/tertiary-exams-schedule';
import { EmptyMessage, ErrorPanel, LoadingRows } from './shared/ScheduleStates';
import { usePagedRows } from './shared/usePagedRows';

export function AccommodationChips({ slotId }: { slotId: string }) {
  const rows = useQuery({
    queryKey: ['tertiary-exams-schedule', 'accommodations', slotId],
    queryFn: () => listSlotAccommodations(slotId),
  });
  const withAdjustments = (rows.data ?? []).filter((r) => r.operational_adjustments.length > 0);
  const { visible, pager } = usePagedRows(withAdjustments);

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Operational arrangements for this slot
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Only what is needed to run the sitting is shown. The basis for any
        arrangement is not available on this screen.
      </Typography>
      {rows.isLoading ? (
        <LoadingRows rows={2} label="Loading arrangements" />
      ) : rows.error ? (
        <ErrorPanel error={rows.error} context="arrangement list" onRetry={() => { void rows.refetch(); }} />
      ) : withAdjustments.length === 0 ? (
        <EmptyMessage>No operational arrangements for seated candidates.</EmptyMessage>
      ) : (
        <>
          <Table size="small" aria-label="Operational arrangements">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Seat</TableCell>
                <TableCell scope="col">Arrangements</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((r) => (
                <TableRow key={r.registration_id}>
                  <TableCell>{r.seat_number}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                      {r.operational_adjustments.map((a) => (
                        <Chip key={a} size="small" variant="outlined" label={adjustmentLabel(a)} />
                      ))}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pager}
        </>
      )}
    </Paper>
  );
}
