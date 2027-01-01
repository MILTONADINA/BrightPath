import type { ReactNode } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import type { Page } from '@/lib/api/attendance-corrections';
import { refusalText } from './correction-refusal';

interface PagedListProps<T> {
  queryKey: QueryKey;
  load: (cursor?: string) => Promise<Page<T>>;
  empty: string;
  children: (rows: T[]) => ReactNode;
}

/** A keyset list read page by page; a failed read is shown as one, never as "none". */
export function PagedList<T>({ queryKey, load, empty, children }: PagedListProps<T>) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    retry: false,
    gcTime: 0,
  });
  if (query.isPending) return <CircularProgress aria-label="Loading" />;
  const rows = query.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
      {query.isError && (
        <>
          <Alert severity="error">{refusalText(query.error)}</Alert>
          <Button sx={{ minHeight: 48 }} onClick={() => void query.refetch()}>Retry</Button>
        </>
      )}
      {!query.isError && rows.length === 0 && <Typography>{empty}</Typography>}
      {rows.length > 0 && children(rows)}
      {query.hasNextPage && (
        <Button sx={{ minHeight: 48 }} disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          Load more
        </Button>
      )}
    </Stack>
  );
}
