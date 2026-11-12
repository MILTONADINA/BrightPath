/**
 * Placement history (FR-002: prior placement history persists). Cursor-paged
 * at 100 rows; a missing value renders "Not recorded", never a guess.
 */
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { usePlacementHistory } from '@/hooks/useBoarding/use-placements';
import { usePlacedLearnerNames } from '@/hooks/useBoarding/use-occupancy';
import type { PlacementHistoryRow } from '@/lib/api/boarding/placements';
import { msg, shortRef } from './custody-messages';
import { CustodyEmpty, CustodyLoading, CustodyReadFailure, LoadMoreButton } from './CustodyStates';

function day(value: string | null): string {
  if (!value) return msg('physical.NOT_RECORDED');
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? msg('physical.NOT_RECORDED')
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

/** Closed status vocabulary of GET /boarding/placements; anything else is not recorded. */
function statusText(row: PlacementHistoryRow): string {
  if (row.status === 'ACTIVE') return msg('placement.history.current');
  if (row.status === 'ENDED') return msg('placement.history.ended');
  if (row.status === 'RESERVED') return msg('placement.history.reserved');
  return msg('physical.NOT_RECORDED');
}

export function PlacementHistoryList({ dormitoryId }: { dormitoryId?: string }) {
  const history = usePlacementHistory(dormitoryId);
  const names = usePlacedLearnerNames();
  const rows = history.data?.pages.flatMap((page) => page.rows) ?? [];

  let body: JSX.Element;
  if (history.isLoading) body = <CustodyLoading />;
  else if (history.error) {
    body = <CustodyReadFailure error={history.error} onRetry={() => void history.refetch()} />;
  } else if (rows.length === 0) body = <CustodyEmpty text={msg('placement.historyEmpty')} />;
  else {
    body = (
      <>
        <TableContainer>
          <Table size="small" aria-labelledby="placement-history-title">
            <TableHead>
              <TableRow>
                <TableCell>{msg('placement.history.learner')}</TableCell>
                <TableCell>{msg('placement.history.bed')}</TableCell>
                <TableCell>{msg('placement.history.start')}</TableCell>
                <TableCell>{msg('placement.history.end')}</TableCell>
                <TableCell>{msg('placement.history.status')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    {row.learner_name ??
                      (row.learner_id ? names.data?.get(row.learner_id) : undefined) ??
                      msg('learner.reference', { ref: shortRef(row.learner_id) })}
                  </TableCell>
                  <TableCell>
                    {[row.room_label, row.bed_number].filter(Boolean).join(' · ') || msg('physical.NOT_RECORDED')}
                  </TableCell>
                  <TableCell>{day(row.start_date)}</TableCell>
                  <TableCell>{row.end_date ? day(row.end_date) : '—'}</TableCell>
                  <TableCell>{statusText(row)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <LoadMoreButton
          hasMore={Boolean(history.hasNextPage)}
          loading={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        />
      </>
    );
  }

  return (
    <Box component="section" aria-labelledby="placement-history-title">
      <Typography id="placement-history-title" variant="h6" component="h2" sx={{ mb: 1 }}>
        {msg('placement.historyTitle')}
      </Typography>
      {body}
    </Box>
  );
}
