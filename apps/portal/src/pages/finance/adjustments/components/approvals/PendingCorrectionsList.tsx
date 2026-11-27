/**
 * Approvals step 1: one keyset page of corrections waiting for approval in
 * the caller's school. Each row has a named "Open" button; money is always
 * shown with its currency code. Nothing is cached between visits (FR-006).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { CorrectionListPage, CorrectionSummary } from '@/lib/api/financial/finance-adjustments/types';
import { EmptyState, LoadingState } from '../AdjustmentsStatus';
import { formatIso, formatLedgerMoney } from '../money-format-helper';
import { kindLabel } from './approval-view-helper';

function OpenButton(props: { row: CorrectionSummary; disabled: boolean; onOpen: (id: string) => void }) {
  const { row } = props;
  const name = `Open ${kindLabel(row.kind).toLowerCase()} correction of ${formatLedgerMoney(row.money)}`;
  return (
    <Button
      variant="outlined"
      size="small"
      aria-label={name}
      disabled={props.disabled}
      onClick={() => props.onOpen(row.id)}
      sx={{ minHeight: 48, minWidth: 48 }}
    >
      Open
    </Button>
  );
}

export function PendingCorrectionsList(props: {
  page: CorrectionListPage | null;
  loading: boolean;
  online: boolean;
  isFirstPage: boolean;
  onOpen: (id: string) => void;
  onNextPage: () => void;
  onFirstPage: () => void;
  onReload: () => void;
}) {
  const { page } = props;
  return (
    <Box component="section" aria-labelledby="approvals-list-title" sx={{ mt: 2 }}>
      <Typography id="approvals-list-title" variant="h6" component="h2" tabIndex={-1}>
        Waiting for approval
      </Typography>
      {props.loading ? <LoadingState label="Loading corrections waiting for approval." /> : null}
      {!props.loading && page && page.items.length === 0 ? (
        <EmptyState message="No corrections are waiting for approval in your school." />
      ) : null}
      {!props.loading && page && page.items.length > 0 ? (
        <TableContainer sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-labelledby="approvals-list-title">
            <caption>
              {`${page.items.length} correction${page.items.length === 1 ? '' : 's'} on this page. ` +
                (page.next_cursor ? 'More are on the next page.' : 'This is the last page.')}
            </caption>
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col">Kind</TableCell>
                <TableCell component="th" scope="col" align="right">Amount</TableCell>
                <TableCell component="th" scope="col">Prepared</TableCell>
                <TableCell component="th" scope="col">Prepared by</TableCell>
                <TableCell component="th" scope="col">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {page.items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell component="th" scope="row">{kindLabel(row.kind)}</TableCell>
                  <TableCell align="right">{formatLedgerMoney(row.money)}</TableCell>
                  <TableCell>{formatIso(row.created_at)}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    {row.caller_is_preparer ? 'You (a different person must approve)' : row.prepared_by}
                  </TableCell>
                  <TableCell>
                    <OpenButton row={row} disabled={!props.online} onOpen={props.onOpen} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : null}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 2 }}>
        <Button variant="outlined" onClick={props.onReload} disabled={!props.online || props.loading} sx={{ minHeight: 48 }}>
          Load the list again
        </Button>
        {!props.isFirstPage ? (
          <Button variant="outlined" onClick={props.onFirstPage} disabled={!props.online || props.loading} sx={{ minHeight: 48 }}>
            First page
          </Button>
        ) : null}
        {page?.next_cursor ? (
          <Button variant="outlined" onClick={props.onNextPage} disabled={!props.online || props.loading} sx={{ minHeight: 48 }}>
            Next page
          </Button>
        ) : null}
      </Box>
    </Box>
  );
}
