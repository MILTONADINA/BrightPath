/**
 * External transfers of this school (FR-011). A keyset list, 25 rows per page and never more
 * than 100, that says whether more rows exist. Rows carry saga identifiers and states only:
 * no learner profile is read here. External transfer is disabled by owner decision O-22-2,
 * so the usual answer is the "not enabled for this release" state.
 */
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  TRANSFER_DIRECTIONS,
  TRANSFER_PAGE_DEFAULT,
  TRANSFER_STATES,
  listTransfers,
  toTransferFailure,
  type TransferDirection,
  type TransferFailure,
  type TransferSaga,
} from '@/lib/api/learner-membership/transfers';
import { TRANSFER_DIRECTION_LABELS, formatTransferInstant, transferStateLabel } from './transfer-stage-model';
import { transferDetailPath } from './transfer-routes';
import { TransferOpenRequestDialog } from './TransferOpenRequestDialog';
import {
  TransferEmpty,
  TransferFailureView,
  TransferLoading,
  TransferOfflineBanner,
} from './TransferStateViews';
import { WRAP_ANYWHERE_SX } from './TransferStateViews.helpers';
import { useTransferLoad } from './useTransferRequest';

interface MorePages { rows: TransferSaga[]; next: string | null; complete: boolean }
const NATIVE_SELECT = { select: { native: true }, inputLabel: { shrink: true } } as const;

export function TransferSagaListPage() {
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [direction, setDirection] = useState<TransferDirection | ''>('');
  const [state, setState] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const filters = { direction: direction || undefined, state: state || undefined };
  const first = useTransferLoad(`${direction}|${state}`, () => listTransfers({ limit: TRANSFER_PAGE_DEFAULT, ...filters }));

  const [more, setMore] = useState<MorePages | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [moreFailure, setMoreFailure] = useState<TransferFailure | null>(null);
  const firstPage = first.data;
  const pageRef = useRef(firstPage);

  // A new first page (filter change or reload) drops every later page; nothing is kept.
  useEffect(() => {
    pageRef.current = firstPage;
    setMore(null);
    setMoreBusy(false);
    setMoreFailure(null);
  }, [firstPage]);

  const rows = firstPage ? [...firstPage.data, ...(more?.rows ?? [])] : [];
  const next = more ? more.next : firstPage?.next_cursor ?? null;
  const complete = more ? more.complete : firstPage?.complete === true;

  const loadMore = async () => {
    if (!next || moreBusy) return;
    if (!online) {
      setMoreFailure({ kind: 'offline', code: null, requestId: null, ambiguous: false });
      return;
    }
    const startedFor = pageRef.current;
    setMoreBusy(true);
    setMoreFailure(null);
    try {
      const page = await listTransfers({ limit: TRANSFER_PAGE_DEFAULT, cursor: next, ...filters });
      if (pageRef.current !== startedFor) return;
      setMore((previous) => ({
        rows: [...(previous?.rows ?? []), ...page.data],
        next: page.next_cursor,
        complete: page.complete,
      }));
    } catch (error) {
      if (pageRef.current === startedFor) setMoreFailure(toTransferFailure(error));
    } finally {
      if (pageRef.current === startedFor) setMoreBusy(false);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', mb: 2 }}>
        <Box>
          <Typography variant="h4" component="h1">External transfers</Typography>
          <Typography variant="body2" color="text.secondary">
            Each transfer moves through separate recorded stages. A pending or failed transfer
            grants no access to any learner record.
          </Typography>
        </Box>
        <Box>
          <Button variant="contained" onClick={() => setDialogOpen(true)} disabled={first.status !== 'ready'}>
            Open transfer request
          </Button>
        </Box>
      </Stack>
      <TransferOfflineBanner online={online} />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <TextField
          select
          label="Direction"
          value={direction}
          onChange={(event) => setDirection(event.target.value as TransferDirection | '')}
          slotProps={NATIVE_SELECT}
          sx={{ minWidth: 260 }}
        >
          <option value="">All directions</option>
          {TRANSFER_DIRECTIONS.map((value) => (
            <option key={value} value={value}>{TRANSFER_DIRECTION_LABELS[value]}</option>
          ))}
        </TextField>
        <TextField
          select
          label="State"
          value={state}
          onChange={(event) => setState(event.target.value)}
          slotProps={NATIVE_SELECT}
          sx={{ minWidth: 260 }}
        >
          <option value="">All states</option>
          {TRANSFER_STATES.map((value) => (
            <option key={value} value={value}>{transferStateLabel(value)}</option>
          ))}
        </TextField>
      </Stack>

      {first.status === 'loading' ? <TransferLoading label="Loading transfers…" /> : null}
      {first.status === 'failed' ? <TransferFailureView failure={first.failure} onRetry={first.reload} /> : null}
      {first.status === 'ready' && rows.length === 0 ? (
        <TransferEmpty title="No transfers yet">
          {direction || state ? 'No transfer matches these filters.' : 'No transfer request has been opened at this school.'}
        </TransferEmpty>
      ) : null}
      {first.status === 'ready' && rows.length > 0 ? (
        <>
          <TableContainer>
            <Table size="small" aria-label="External transfers">
              <TableHead>
                <TableRow>
                  <TableCell>Counterpart institution</TableCell>
                  <TableCell>Direction</TableCell>
                  <TableCell>State</TableCell>
                  <TableCell>Opened</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell sx={WRAP_ANYWHERE_SX}>
                      <Link component={RouterLink} to={transferDetailPath(row.id)} dir="auto">
                        {row.counterpart_ref}
                      </Link>
                    </TableCell>
                    <TableCell>{TRANSFER_DIRECTION_LABELS[row.direction]}</TableCell>
                    <TableCell>{row.completed ? 'Completed' : `Not complete: ${transferStateLabel(row.state)}`}</TableCell>
                    <TableCell>{formatTransferInstant(row.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography role="status" variant="body2" sx={{ mt: 2 }}>
            {complete && !next
              ? `All ${rows.length} matching transfers are shown.`
              : `${rows.length} transfers are shown. More may exist.`}
          </Typography>
          {moreFailure ? <TransferFailureView failure={moreFailure} onRetry={() => void loadMore()} /> : null}
          {next ? (
            <Button sx={{ mt: 1 }} variant="outlined" onClick={() => void loadMore()} disabled={moreBusy || !online}>
              {moreBusy ? 'Loading…' : 'Load more transfers'}
            </Button>
          ) : null}
        </>
      ) : null}

      {dialogOpen ? (
        <TransferOpenRequestDialog
          open
          online={online}
          initialLearnerId={searchParams.get('learner_id') ?? undefined}
          onClose={() => setDialogOpen(false)}
          onOpened={(saga) => { void navigate(transferDetailPath(saga.id)); }}
        />
      ) : null}
    </Box>
  );
}

export default TransferSagaListPage;
