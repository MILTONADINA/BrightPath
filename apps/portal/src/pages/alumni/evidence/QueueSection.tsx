import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import type { UseInfiniteQueryResult, InfiniteData } from '@tanstack/react-query';
import { FailureAlert } from '../FailureAlert';

export function QueueSection<T>({ title, none, list, row }: {
  title: string;
  none: string;
  list: UseInfiniteQueryResult<InfiniteData<{ data: T[] }>>;
  row: (item: T) => ReactNode;
}) {
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="h6">{title}</Typography>
      {list.isLoading && <CircularProgress aria-label={`Loading: ${title}`} />}
      {list.error && <FailureAlert error={list.error} onRetry={() => void list.refetch()} />}
      {!list.error && list.data && rows.length === 0 && !list.hasNextPage && <Typography>{none}</Typography>}
      {!list.error && rows.map(row)}
      {list.hasNextPage && (
        <Button onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage} sx={{ minHeight: 48 }}>
          Load more
        </Button>
      )}
    </Box>
  );
}
