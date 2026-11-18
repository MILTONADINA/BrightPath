/**
 * US-86.1 append-only decision chain. Each version shows what it supersedes;
 * nothing here edits or deletes a version. Keyset pages of at most 100.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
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
import Typography from '@mui/material/Typography';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import {
  fetchTertiaryDecisionHistory,
  type TertiaryEligibilityDecision,
} from '@/lib/api/tertiary-attendance-decisions-api';
import { TERTIARY_QUERY_OPTIONS } from './decision-context';
import { EligibilityStateChip } from './EligibilityStateChip';
import { PanelEmpty, PanelError, PanelSkeleton } from './TertiaryPanelStates';

const HISTORY_PAGE_SIZE = 25;

export function formatTertiaryDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

const KIND_TEXT: Record<string, string> = {
  DECISION: 'Decision',
  OVERRIDE: 'Override',
  CORRECTION: 'Correction',
};

export function HistoryTable({ rows }: { rows: TertiaryEligibilityDecision[] }) {
  const versionOf = new Map(rows.map((r) => [r.id, r.version_no]));
  return (
    <Table size="small" aria-label="Decision history">
      <caption>Every version is kept. A later version links to the one it supersedes.</caption>
      <TableHead>
        <TableRow>
          <TableCell component="th" scope="col">Version</TableCell>
          <TableCell component="th" scope="col">State</TableCell>
          <TableCell component="th" scope="col">Kind</TableCell>
          <TableCell component="th" scope="col">Reason</TableCell>
          <TableCell component="th" scope="col">Supersedes</TableCell>
          <TableCell component="th" scope="col">Override expires</TableCell>
          <TableCell component="th" scope="col">Recorded</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id} data-testid={`history-row-${row.version_no}`}>
            <TableCell component="th" scope="row">v{row.version_no}</TableCell>
            <TableCell><EligibilityStateChip state={row.state} /></TableCell>
            <TableCell>{KIND_TEXT[row.kind] ?? row.kind}</TableCell>
            <TableCell sx={{ maxWidth: 280, whiteSpace: 'pre-wrap' }}>{row.reason}</TableCell>
            <TableCell>
              {row.supersedes_id ? (
                <span>
                  <LinkOutlined fontSize="inherit" aria-hidden />{' '}
                  {versionOf.has(row.supersedes_id)
                    ? `Supersedes v${versionOf.get(row.supersedes_id)}`
                    : `Supersedes ${row.supersedes_id.slice(0, 8)}`}
                </span>
              ) : (
                'First version'
              )}
            </TableCell>
            <TableCell>{formatTertiaryDate(row.override_expires)}</TableCell>
            <TableCell>{formatTertiaryDate(row.created_at)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

interface Props {
  decisionId: string | null;
  open: boolean;
  onClose: () => void;
}

export function DecisionHistoryDialog({ decisionId, open, onClose }: Props) {
  const query = useInfiniteQuery({
    queryKey: ['tertiary-attendance', 'history', decisionId],
    queryFn: ({ pageParam }) =>
      fetchTertiaryDecisionHistory(decisionId as string, {
        limit: HISTORY_PAGE_SIZE,
        cursor: pageParam,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : undefined),
    enabled: open && Boolean(decisionId),
    ...TERTIARY_QUERY_OPTIONS,
  });
  const rows = query.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth aria-labelledby="history-title">
      <DialogTitle id="history-title">Decision history</DialogTitle>
      <DialogContent>
        {query.isPending ? (
          <PanelSkeleton label="decision history" />
        ) : query.isError ? (
          <PanelError error={query.error} onRetry={() => void query.refetch()} />
        ) : rows.length === 0 ? (
          <PanelEmpty />
        ) : (
          <>
            <HistoryTable rows={rows} />
            {query.hasNextPage && (
              <Button
                sx={{ mt: 1, minHeight: 44 }}
                onClick={() => void query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
              >
                {query.isFetchingNextPage ? 'Loading…' : 'Show older versions'}
              </Button>
            )}
          </>
        )}
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
          History cannot be edited. A change is recorded as a new linked version.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ minHeight: 44 }}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
