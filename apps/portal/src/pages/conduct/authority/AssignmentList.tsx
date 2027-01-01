/** A paged list of assignments with at most one act per row. */
import { useRef, type ReactNode } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type { AssignmentRow } from '@/lib/api/disciplinary/conduct-authority';
import { PARTITION_PURPOSE } from '../conduct-copy';
import { AuthorityReadError } from './AuthorityFrame';
import { ceremonyErrorText, COPY, formatDay } from './authority-copy';

interface Act {
  label: string;
  allowed: (row: AssignmentRow) => boolean;
  run: (row: AssignmentRow, body: { intent_id: string; expected_version: number }) => Promise<void>;
}

const describeRow = (row: AssignmentRow) =>
  `${row.person_name ?? 'Name not recorded'}: ${
    row.partition ? (PARTITION_PURPOSE[row.partition] ?? row.partition) : `safety of ${row.learner_name ?? 'a learner'}`
  }${row.record_label ? `, only ${row.record_label}` : ''}`;

export function AssignmentList({
  queryKey,
  fetchPage,
  empty,
  act,
}: {
  queryKey: readonly unknown[];
  fetchPage: (after: string | null) => Promise<{ data: AssignmentRow[]; nextCursor: string | null }>;
  empty: ReactNode;
  act?: Act;
}) {
  const client = useQueryClient();
  const intents = useRef<Map<string, string>>(new Map());
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const run = useMutation({
    mutationFn: async (row: AssignmentRow) => {
      const key = `${row.id}:${row.version}`;
      const id = intents.current.get(key) ?? crypto.randomUUID();
      intents.current.set(key, id);
      await act?.run(row, { intent_id: id, expected_version: row.version });
    },
    onSettled: () => void client.invalidateQueries(),
  });
  if (query.isPending) return <Skeleton variant="rounded" height={80} />;
  if (query.isError && !query.data) {
    return <AuthorityReadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <>
      {run.isError && (
        <Alert severity="error" role="alert">
          {ceremonyErrorText(run.error)}
        </Alert>
      )}
      {rows.length === 0 && <Typography role="status">{empty}</Typography>}
      {rows.map((row) => (
        <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle1">{describeRow(row)}</Typography>
          {row.expires_at && (
            <Typography variant="body2" color="text.secondary">
              Ends: {formatDay(row.expires_at, '')}
            </Typography>
          )}
          {act?.allowed(row) && (
            <Button variant="outlined" sx={{ mt: 1, minBlockSize: 48 }} disabled={run.isPending} aria-label={`${act.label}: ${describeRow(row)}`} onClick={() => run.mutate(row)}>
              {act.label}
            </Button>
          )}
        </Paper>
      ))}
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} sx={{ minBlockSize: 48 }}>
          {COPY.more}
        </Button>
      )}
    </>
  );
}
