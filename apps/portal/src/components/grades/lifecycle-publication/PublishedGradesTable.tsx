/**
 * FR-009 / FR-011 — the current published projection of one assessment, as
 * seen by authorized staff. One row per learner, current state only: draft,
 * rejected, withdrawn and superseded versions never appear here. Columns are an
 * explicit allowlist — no rank, position, percentile, ability or risk column
 * exists (FR-001). Keyset paginated, at most 100 rows per page.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import {
  listPublishedGrades,
  type PublishedGradeRow,
} from '@/lib/api/academic-publication/grade-publication';
import { describeLifecycleError } from './lifecycle-errors';
import { LifecycleErrorAlert, OneCurrentStateBanner } from './LifecycleAlerts';
import { formatGradeValue } from './LifecycleAlerts.helpers';
import {
  classDisplay,
  learnerDisplay,
  publishedGradesKey,
  PUBLISHED_COLUMNS,
} from './PublishedGradesTable.helpers';

export const PUBLISHED_PAGE_SIZE = 50;

interface Props {
  assessmentId: string;
  /** Overrides the name the published read returns. */
  learnerLabel?: (learnerId: string) => string;
  onOpenHistory: (row: PublishedGradeRow) => void;
}

export function PublishedGradesTable({ assessmentId, learnerLabel, onOpenHistory }: Props) {
  const query = useInfiniteQuery({
    queryKey: publishedGradesKey(assessmentId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      listPublishedGrades({ assessmentId, cursor: pageParam, limit: PUBLISHED_PAGE_SIZE }),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: Boolean(assessmentId),
  });

  if (query.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }
  if (query.error) {
    return <LifecycleErrorAlert error={describeLifecycleError(query.error)} />;
  }

  const rows = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Box data-testid="published-grades">
      <OneCurrentStateBanner />
      {rows.length === 0 ? (
        <Alert severity="info">No grade on this assessment is currently published.</Alert>
      ) : (
        <Table size="small" aria-label="Current published grades">
          <TableHead>
            <TableRow>
              {PUBLISHED_COLUMNS.map((c) => (
                <TableCell key={c}>{c}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.learner_id} data-testid={`published-row-${row.learner_id}`}>
                <TableCell>{learnerLabel ? learnerLabel(row.learner_id) : learnerDisplay(row.learner_name)}</TableCell>
                <TableCell>{classDisplay(row.class_name)}</TableCell>
                <TableCell>v{row.version}</TableCell>
                <TableCell>{formatGradeValue(row.value, row.max_value)}</TableCell>
                <TableCell>
                  <Button size="small" sx={{ minHeight: 48 }} onClick={() => onOpenHistory(row)}>
                    History &amp; actions
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {query.hasNextPage && (
        <Button
          size="small"
          sx={{ mt: 1 }}
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
        >
          Load more
        </Button>
      )}
    </Box>
  );
}
