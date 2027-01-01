import type { ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button, CircularProgress, Stack, Typography } from '@mui/material';
import { RefusalNotice } from './refusal';

export interface GovernedPage<Row> {
  rows: Row[];
  next: string | null;
}

interface Props<Row> {
  queryKey: readonly unknown[];
  load: (cursor: string | null) => Promise<GovernedPage<Row>>;
  /** `loaded` is every row read so far; `complete` says no page is unread. */
  render: (row: Row, loaded: Row[], complete: boolean) => ReactNode;
  emptyText: string;
  enabled?: boolean;
}

/** Cursor-paged list with loading, empty, error and refused states. */
export function GovernedPager<Row extends { id: string }>({ queryKey, load, render, emptyText, enabled = true }: Props<Row>) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled,
    retry: false,
    gcTime: 0,
  });
  if (query.isError) {
    return (
      <Stack spacing={1}>
        <RefusalNotice error={query.error} />
        <Button onClick={() => { void query.refetch(); }}>Reload</Button>
      </Stack>
    );
  }
  if (query.isPending) return <CircularProgress aria-label="Loading" />;
  const rows = query.data.pages.flatMap((page) => page.rows);
  return (
    <Stack spacing={1}>
      {rows.length === 0 && <Typography color="text.secondary">{emptyText}</Typography>}
      {rows.map((row) => <div key={row.id}>{render(row, rows, !query.hasNextPage)}</div>)}
      {query.hasNextPage && (
        <Button disabled={query.isFetchingNextPage} onClick={() => { void query.fetchNextPage(); }}>
          Load more
        </Button>
      )}
    </Stack>
  );
}
