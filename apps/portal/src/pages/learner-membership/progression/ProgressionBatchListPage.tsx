/**
 * Progression batches of this school (FR-010, FR-013): a keyset list, 25 rows a page and
 * never more than 100, so an interrupted batch can be found and resumed. Rows carry batch
 * references and states only.
 */
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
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
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  PROGRESSION_PAGE_DEFAULT,
  listProgressionBatches,
  type ProgressionBatchSummary,
} from '@/lib/api/learner-membership/progression';
import { batchStatusLabel, formatRecordedAt, PROGRESSION_ROUTES } from '../progression-copy';
import { classifyProgressionError, offlineFailure, type ProgressionFailure } from '../progression-errors';
import {
  ProgressionEmpty,
  ProgressionFailureView,
  ProgressionLoading,
  ProgressionOfflineBanner,
} from './ProgressionStateViews';
import { TARGET_SX, WRAP_SX } from './ProgressionStateViews.helpers';
import { useProgressionLoad } from './useProgressionRequest';

interface MorePages { rows: ProgressionBatchSummary[]; next: string | null; complete: boolean }

export function ProgressionBatchListPage() {
  const online = useOnlineStatus();
  const first = useProgressionLoad('batches', () => listProgressionBatches({ limit: PROGRESSION_PAGE_DEFAULT }));
  const [more, setMore] = useState<MorePages | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ProgressionFailure | null>(null);
  const pageRef = useRef(first.data);

  useEffect(() => {
    pageRef.current = first.data;
    setMore(null);
    setFailure(null);
  }, [first.data]);

  const rows = first.data ? [...first.data.data, ...(more?.rows ?? [])] : [];
  const next = more ? more.next : first.data?.next_cursor ?? null;
  const complete = more ? more.complete : first.data?.complete === true;

  const loadMore = async () => {
    if (!next || busy) return;
    if (!online) return setFailure(offlineFailure());
    const startedFor = pageRef.current;
    setBusy(true);
    setFailure(null);
    try {
      const page = await listProgressionBatches({ limit: PROGRESSION_PAGE_DEFAULT, cursor: next });
      if (pageRef.current === startedFor) {
        setMore((previous) => ({ rows: [...(previous?.rows ?? []), ...page.data], next: page.next_cursor, complete: page.complete }));
      }
    } catch (error) {
      if (pageRef.current === startedFor) setFailure(classifyProgressionError(error, { mutation: false }));
    } finally {
      if (pageRef.current === startedFor) setBusy(false);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h4" component="h1">Progression batches</Typography>
        <Box>
          <Button component={RouterLink} to={PROGRESSION_ROUTES.newBatch} variant="contained" sx={TARGET_SX}>
            Apply approved decisions
          </Button>
        </Box>
      </Stack>
      <ProgressionOfflineBanner online={online} />
      {first.status === 'loading' ? <ProgressionLoading label="Loading batches…" /> : null}
      {first.status === 'failed' ? <ProgressionFailureView failure={first.failure} onRetry={first.reload} /> : null}
      {first.status === 'ready' && rows.length === 0 ? (
        <ProgressionEmpty title="No batches yet">No approved decisions have been applied in a batch at this school.</ProgressionEmpty>
      ) : null}
      {first.status === 'ready' && rows.length > 0 ? (
        <>
          <TableContainer>
            <Table size="small" aria-label="Progression batches">
              <TableHead>
                <TableRow>
                  <TableCell>Batch</TableCell>
                  <TableCell>State</TableCell>
                  <TableCell>Items</TableCell>
                  <TableCell>Started</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell sx={WRAP_SX}>
                      <Link component={RouterLink} to={PROGRESSION_ROUTES.batch(row.id)}>{row.id}</Link>
                    </TableCell>
                    <TableCell>{batchStatusLabel(row.status)}</TableCell>
                    <TableCell>{row.item_count}</TableCell>
                    <TableCell>{formatRecordedAt(row.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography role="status" variant="body2" sx={{ mt: 2 }}>
            {complete && !next ? `All ${rows.length} batches are shown.` : `${rows.length} batches are shown. More may exist.`}
          </Typography>
          {failure ? <ProgressionFailureView failure={failure} onRetry={() => void loadMore()} /> : null}
          {next ? (
            <Button sx={{ mt: 1, ...TARGET_SX }} variant="outlined" onClick={() => void loadMore()} disabled={busy || !online}>
              {busy ? 'Loading…' : 'Load more batches'}
            </Button>
          ) : null}
        </>
      ) : null}
    </Box>
  );
}

export default ProgressionBatchListPage;
