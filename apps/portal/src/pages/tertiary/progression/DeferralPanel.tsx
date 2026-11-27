/**
 * Deferral and reinstatement records (FR-009, FR-017, US-84.8).
 * The list shows only the minimal ordinary state and interval. Recorded
 * consequences load on an explicit action; the protected reason loads only on
 * a separate explicit action, only for a holder of the separate grant, is
 * never cached and is cleared when the dialog closes (the backend audits it).
 * Holders of tertiary.deferral.decide (the backend's page action) also get
 * the deferral decision form and, on a current approved deferral, the
 * reinstatement request, which revalidates rather than toggles a status.
 */
import { useState, type ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  classifyFailure,
  fetchDeferrals,
  type DeferralItem,
} from './progression-api';
import { DeferralDetailDialog, type DetailRequest } from './DeferralDetailDialog';
import {
  DeniedState,
  EmptyState,
  LoadingRows,
  RetryError,
  StatusChip,
} from './ProgressionStates';
import { formatDay } from './ProgressionStates.helpers';
import { DeferralDecisionDialog } from './DeferralDecisionDialog';
import { ReinstatementDialog } from './ReinstatementDialog';
import { canReinstate } from './ReinstatementDialog.helpers';

const MIN_REFRESH_MS = 60_000;

interface RowProps {
  row: DeferralItem;
  canReadReason: boolean;
  canDecide: boolean;
  onOpen: (request: DetailRequest) => void;
  onReinstate: (row: DeferralItem) => void;
}

function DeferralRow({ row, canReadReason, canDecide, onOpen, onReinstate }: RowProps) {
  return (
    <TableRow hover>
      <TableCell>{row.learner_ref}</TableCell>
      <TableCell>
        <StatusChip family="deferral" value={row.state} />
      </TableCell>
      <TableCell>
        {formatDay(row.effective_from)}
        {row.kind === 'DEFERRAL' ? ` to ${formatDay(row.effective_to)}` : ''}
      </TableCell>
      <TableCell>Version {row.version_no}</TableCell>
      <TableCell>
        <Stack direction="row" spacing={1}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => onOpen({ kind: 'consequences', deferral: row })}
            aria-label={`Show recorded consequences for ${row.learner_ref}, version ${row.version_no}`}
          >
            Consequences
          </Button>
          {canReadReason && row.kind === 'DEFERRAL' && (
            <Button
              size="small"
              variant="text"
              onClick={() => onOpen({ kind: 'reason', deferral: row })}
              aria-label={`View protected reason for ${row.learner_ref}, version ${row.version_no}`}
            >
              View protected reason
            </Button>
          )}
          {canDecide && canReinstate(row) && (
            <Button
              size="small"
              variant="contained"
              onClick={() => onReinstate(row)}
              aria-label={`Request reinstatement for ${row.learner_ref}, version ${row.version_no}`}
            >
              Reinstate
            </Button>
          )}
        </Stack>
      </TableCell>
    </TableRow>
  );
}

export function DeferralPanel({
  organizationId,
  learnerRef,
}: {
  organizationId: string;
  learnerRef?: string;
}) {
  const [detail, setDetail] = useState<DetailRequest | null>(null);
  const [deciding, setDeciding] = useState(false);
  const [reinstating, setReinstating] = useState<DeferralItem | null>(null);

  const query = useInfiniteQuery({
    queryKey: ['tertiary-deferrals', organizationId, learnerRef ?? ''],
    queryFn: ({ pageParam }) =>
      fetchDeferrals(organizationId, learnerRef, pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    staleTime: MIN_REFRESH_MS,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    retry: (count, error) => classifyFailure(error) === 'error' && count < 2,
  });

  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  const canReadReason = query.data?.pages[0]?.actions.read_reason ?? false;
  const canDecide = query.data?.pages[0]?.actions.decide ?? false;

  let body: ReactNode;
  if (query.isPending) {
    body = <LoadingRows label="Loading deferrals" />;
  } else if (query.isError) {
    body =
      classifyFailure(query.error) === 'denied' ? (
        <DeniedState message="You do not hold a deferral capability for this school." />
      ) : (
        <RetryError
          message="Deferrals could not be loaded."
          onRetry={() => void query.refetch()}
        />
      );
  } else if (rows.length === 0 && !query.hasNextPage) {
    body = <EmptyState message="No deferrals recorded." />;
  } else {
    body = (
      <TableContainer>
        <Table size="small" aria-label="Deferrals and reinstatements">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Learner</TableCell>
              <TableCell scope="col">State</TableCell>
              <TableCell scope="col">Interval</TableCell>
              <TableCell scope="col">Version</TableCell>
              <TableCell scope="col">Details</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <DeferralRow
                key={row.id}
                row={row}
                canReadReason={canReadReason}
                canDecide={canDecide}
                onOpen={setDetail}
                onReinstate={setReinstating}
              />
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  }

  return (
    <Box component="section" aria-labelledby="deferrals-heading">
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography id="deferrals-heading" variant="h6" component="h2">
          Deferrals
        </Typography>
        <Stack direction="row" spacing={1}>
          {canDecide && (
            <Button variant="contained" onClick={() => setDeciding(true)}>
              Record deferral decision
            </Button>
          )}
          <Button variant="text" onClick={() => void query.refetch()} disabled={query.isFetching}>
            Refresh
          </Button>
        </Stack>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Ordinary status shows the minimal deferral state only. Durations and consequences come
        from the approved programme policy; no default duration is assumed.
      </Typography>
      {body}
      {query.hasNextPage && (
        <Button
          sx={{ mt: 2 }}
          variant="outlined"
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
        >
          {query.isFetchingNextPage ? 'Loading more' : 'Load more deferrals'}
        </Button>
      )}
      <DeferralDetailDialog
        organizationId={organizationId}
        request={detail}
        onClose={() => setDetail(null)}
        onReinstate={
          canDecide
            ? (row) => {
                setDetail(null);
                setReinstating(row);
              }
            : undefined
        }
      />
      {deciding && (
        <DeferralDecisionDialog
          organizationId={organizationId}
          open
          onClose={() => setDeciding(false)}
        />
      )}
      {reinstating && (
        <ReinstatementDialog
          key={reinstating.id}
          organizationId={organizationId}
          deferral={reinstating}
          open
          onClose={() => setReinstating(null)}
        />
      )}
    </Box>
  );
}
