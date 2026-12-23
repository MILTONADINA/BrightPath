/**
 * FR-020 — the approved, unpublished versions of one assessment, with Publish
 * on each. It is the publisher's list of what can be published, not history.
 */
import { useState } from 'react';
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
  listGradesAwaitingPublication,
  type AwaitingPublicationRow,
} from '@/lib/api/academic-publication/grade-publication';
import { describeLifecycleError } from './lifecycle-errors';
import { LifecycleErrorAlert } from './LifecycleAlerts';
import { formatGradeValue } from './LifecycleAlerts.helpers';
import { PublishGradeDialog } from './PublishGradeDialog';
import { PUBLISHED_PAGE_SIZE } from './PublishedGradesTable';
import { awaitingPublicationKey } from './PublishedGradesTable.helpers';

interface Props {
  assessmentId: string;
  learnerLabel?: (learnerId: string) => string;
  /** Invalidate this list, the published projection and history. */
  onPublished: () => void;
}

export function AwaitingPublicationTable({ assessmentId, learnerLabel, onPublished }: Props) {
  const [target, setTarget] = useState<AwaitingPublicationRow | null>(null);
  const query = useInfiniteQuery({
    queryKey: awaitingPublicationKey(assessmentId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      listGradesAwaitingPublication({ assessmentId, cursor: pageParam, limit: PUBLISHED_PAGE_SIZE }),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  // Pending covers a read paused offline: never claim the list is empty then.
  if (query.isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }
  if (query.error) {
    return <LifecycleErrorAlert error={describeLifecycleError(query.error)} />;
  }

  const rows = query.data.pages.flatMap((p) => p.items);

  return (
    <Box data-testid="awaiting-publication">
      {rows.length === 0 ? (
        <Alert severity="info">No approved grade on this assessment is waiting for publication.</Alert>
      ) : (
        <Table size="small" aria-label="Grades awaiting publication">
          <TableHead>
            <TableRow>
              <TableCell>Learner</TableCell>
              <TableCell>Version</TableCell>
              <TableCell>Value</TableCell>
              <TableCell>Publication</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.learner_id} data-testid={`awaiting-row-${row.learner_id}`}>
                <TableCell>{learnerLabel ? learnerLabel(row.learner_id) : row.learner_id}</TableCell>
                <TableCell>v{row.version}</TableCell>
                <TableCell>{formatGradeValue(row.value, row.max_value)}</TableCell>
                <TableCell>
                  <Button size="small" variant="contained" onClick={() => setTarget(row)}>
                    Publish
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
      <PublishGradeDialog
        open={target !== null}
        version={target}
        onClose={() => setTarget(null)}
        onPublished={() => {
          setTarget(null);
          onPublished();
        }}
      />
    </Box>
  );
}
