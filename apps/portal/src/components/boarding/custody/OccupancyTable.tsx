/**
 * Occupancy list for one dormitory (US-06.3, FR-003, FR-013). Each placed
 * learner shows only the latest recorded observation; none recorded is
 * "Not recorded", never present, absent or at home.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { useDormitoryOccupancy, usePlacedLearnerNames } from '@/hooks/useBoarding/use-occupancy';
import { formatObservedAt, msg, shortRef } from './custody-messages';
import { CustodyEmpty, CustodyLoading, CustodyReadFailure, LoadMoreButton } from './CustodyStates';
import { PhysicalStateChip } from './CustodyStatusChips';
import { ObservationDialog } from './ObservationDialog';

export function OccupancyTable({ dormitoryId, online }: { dormitoryId: string; online: boolean }) {
  const occupancy = useDormitoryOccupancy(dormitoryId);
  const names = usePlacedLearnerNames(Boolean(dormitoryId));
  const [recording, setRecording] = useState<{ id: string; label: string } | null>(null);
  const [saved, setSaved] = useState(false);

  if (occupancy.isLoading) return <CustodyLoading />;
  if (occupancy.error) {
    return <CustodyReadFailure error={occupancy.error} onRetry={() => void occupancy.refetch()} />;
  }
  const rows = occupancy.data?.pages.flatMap((page) => page.rows) ?? [];
  if (rows.length === 0) return <CustodyEmpty text={msg('occupancy.empty')} />;

  const label = (learnerId: string) =>
    names.data?.get(learnerId) ?? msg('learner.reference', { ref: shortRef(learnerId) });

  return (
    <>
      <div aria-live="polite">
        {saved ? <Alert severity="success" sx={{ mb: 2 }}>{msg('occupancy.saved')}</Alert> : null}
      </div>
      <TableContainer>
        <Table size="small" aria-label={msg('occupancy.title')}>
          <TableHead>
            <TableRow>
              <TableCell>{msg('occupancy.col.learner')}</TableCell>
              <TableCell>{msg('occupancy.col.state')}</TableCell>
              <TableCell>{msg('occupancy.col.location')}</TableCell>
              <TableCell>{msg('occupancy.col.observed')}</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.bed_allocation_id || row.learner_id} data-testid={`occupancy-row-${row.learner_id}`}>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{label(row.learner_id)}</TableCell>
                <TableCell>
                  <PhysicalStateChip state={row.physical_state} />
                </TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.location ?? '—'}</TableCell>
                <TableCell>{row.physical_state === 'NOT_RECORDED' && !row.observed_at ? '—' : formatObservedAt(row.observed_at)}</TableCell>
                <TableCell>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={!online}
                    onClick={() => {
                      setSaved(false);
                      setRecording({ id: row.learner_id, label: label(row.learner_id) });
                    }}
                    sx={{ minHeight: 48 }}
                  >
                    {msg('occupancy.record')}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <LoadMoreButton
        hasMore={Boolean(occupancy.hasNextPage)}
        loading={occupancy.isFetchingNextPage}
        onClick={() => void occupancy.fetchNextPage()}
      />
      {recording ? (
        <ObservationDialog
          learnerId={recording.id}
          learnerLabel={recording.label}
          online={online}
          onClose={() => setRecording(null)}
          onSaved={() => {
            setRecording(null);
            setSaved(true);
          }}
        />
      ) : null}
    </>
  );
}
