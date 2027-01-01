/**
 * FR-022 — the publisher's way to a first publication: the approved, not yet
 * published grade versions the server lists. The publisher chooses a row and
 * confirms the audience; no id is typed. A failed or paused read is shown as
 * not loaded, never as none.
 */
import { useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { ReadFailure, Unanswered } from '@/components/assessments/GradesTable';
import {
  listAwaitingPublication,
  type AwaitingPublicationRow,
} from '@/lib/api/academic-publication/grade-awaiting-publication';
import { formatGradeValue } from './LifecycleAlerts.helpers';
import { gradeScopeKey, useGradeScope } from './PublishedGradesTable.helpers';
import { PublishGradeDialog } from './PublishGradeDialog';

const PAGE_SIZE = 50;
const COLUMNS = ['Assessment', 'Subject', 'Learner', 'Version', 'Value', 'Publication'];

export function AwaitingPublicationPanel() {
  const queryClient = useQueryClient();
  const scope = useGradeScope();
  const [chosen, setChosen] = useState<AwaitingPublicationRow | null>(null);
  const query = useInfiniteQuery({
    queryKey: [...gradeScopeKey(scope), 'awaiting-publication'],
    refetchOnMount: 'always',
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listAwaitingPublication({ cursor: pageParam, limit: PAGE_SIZE }),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  // Closing after a refusal or a success re-reads: the row may have moved on.
  const close = () => {
    setChosen(null);
    void queryClient.invalidateQueries({ queryKey: gradeScopeKey(scope), type: 'all' });
  };

  if (query.isPending || query.isRefetching || query.isPaused) {
    return <Unanswered paused={query.isPaused} label="Loading grades..." retry={() => void query.refetch()} />;
  }
  if (query.isError && !query.isFetchNextPageError) {
    return <ReadFailure error={query.error} retry={() => void query.refetch()} />;
  }

  const rows = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {rows.length === 0 && !query.hasNextPage ? (
        <Alert severity="info" role="status">No approved grade is waiting for publication.</Alert>
      ) : (
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflowX: 'auto' }}>
          <Table aria-label="Grades awaiting publication">
            <TableHead>
              <TableRow>
                {COLUMNS.map((column) => (
                  <TableCell key={column}>{column}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => {
                const assessment = row.assessment_name ?? 'Name not available';
                const { version } = row;
                const learner = row.learner_name ?? 'Name not available';
                return (
                  <TableRow key={version.id} data-testid={`awaiting-row-${version.id}`}>
                    <TableCell>{assessment}</TableCell>
                    <TableCell>{row.subject_name ?? 'Name not available'}</TableCell>
                    <TableCell>{learner}</TableCell>
                    <TableCell>v{version.version}</TableCell>
                    <TableCell>{formatGradeValue(version.value, version.max_value)}</TableCell>
                    <TableCell>
                      <Button
                        variant="outlined"
                        sx={{ minHeight: 48 }}
                        aria-label={`Publish ${assessment} for learner ${learner}`}
                        onClick={() => setChosen(row)}
                      >
                        Publish
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      )}
      {query.isFetchNextPageError && (
        <ReadFailure error={query.error} retry={() => void query.fetchNextPage()} />
      )}
      {query.hasNextPage && (
        <Button
          sx={{ alignSelf: 'flex-start', minHeight: 48 }}
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
        >
          Load more
        </Button>
      )}
      <PublishGradeDialog
        open={chosen !== null}
        version={chosen?.version ?? null}
        onClose={close}
        onPublished={close}
      />
    </Box>
  );
}
