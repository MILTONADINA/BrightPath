/**
 * Feature 96 FR-019: the school's onboarding batches, newest first, so placing
 * does not depend on the browser that made the batch. Counts only, no learner.
 */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { backendApi } from '@/lib/api/backend-api-client';
import { PlaceLearnersForm } from './PlaceLearnersForm';
import { PlaceLearnersSection } from './PlaceLearnersSection';

interface BatchRow {
  batch_id: string;
  created_at: string;
  created_by_name: string;
  state: string;
  counts: { total: number; placed: number; unplaced: number };
}

interface BatchPage {
  data: BatchRow[];
  meta: { hasMore: boolean; nextCursor: string | null };
}

const STATE_LABELS: Record<string, string> = {
  validated: 'Checked, not saved',
  processing: 'Saving',
  committed: 'Saved',
  completed_with_failures: 'Saved with refusals',
  cancelled: 'Cancelled',
};
const FINISHED = ['committed', 'completed_with_failures'];
const targetSx = { minBlockSize: 48 } as const;

export function SchoolBatchList({ organizationId, online }: { organizationId: string; online: boolean }) {
  const [placing, setPlacing] = useState<string | null>(null);
  const batches = useInfiniteQuery({
    queryKey: ['school-learner-batches', organizationId],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) =>
      (
        await backendApi.get<BatchPage>('/enrollments/batches', {
          params: { organization_id: organizationId, ...(pageParam ? { cursor: pageParam } : {}) },
        })
      ).data,
    getNextPageParam: (last) => last.meta?.nextCursor ?? undefined,
    retry: false,
  });
  const rows = batches.data?.pages.flatMap((page) => page.data ?? []) ?? [];

  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2 } }} component="section" aria-labelledby="school-batches-title">
      <Stack spacing={2}>
        <Typography id="school-batches-title" variant="h6" component="h2">
          Batches
        </Typography>
        {batches.isError && (
          <Alert severity="error" role="alert">
            The batches could not be loaded. Reload the page to try again.
          </Alert>
        )}
        {!batches.isError && !batches.isPending && rows.length === 0 && (
          <Typography color="text.secondary">No batch has been made at this school yet.</Typography>
        )}
        {rows.length > 0 && (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Batches">
              <TableHead>
                <TableRow>
                  {['Made', 'By', 'State', 'Placed', 'Actions'].map((label) => (
                    <TableCell key={label} scope="col">
                      {label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((batch) => (
                  <TableRow key={batch.batch_id}>
                    <TableCell>{new Date(batch.created_at).toLocaleDateString()}</TableCell>
                    <TableCell>{batch.created_by_name}</TableCell>
                    <TableCell>{STATE_LABELS[batch.state] ?? batch.state}</TableCell>
                    <TableCell>
                      {batch.counts.placed} of {batch.counts.total} placed
                    </TableCell>
                    <TableCell>
                      {FINISHED.includes(batch.state) && batch.counts.unplaced > 0 && (
                        <PlaceLearnersSection
                          organizationId={organizationId}
                          onboardingBatchId={batch.batch_id}
                          online={online}
                          onOpen={() => setPlacing(batch.batch_id)}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {batches.hasNextPage && (
          <Button onClick={() => void batches.fetchNextPage()} disabled={batches.isFetchingNextPage} sx={targetSx}>
            Show older batches
          </Button>
        )}
        {placing && (
          <PlaceLearnersForm key={placing} organizationId={organizationId} onboardingBatchId={placing} online={online} />
        )}
      </Stack>
    </Paper>
  );
}
