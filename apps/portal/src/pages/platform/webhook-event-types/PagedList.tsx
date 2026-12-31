import type { ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type { KeysetPage } from '@/lib/api/platform/webhook-event-types';
import { apiErrorCode } from '@/lib/api/step-up-signal';

interface Props<T> {
  queryKey: string;
  label: string;
  empty: string;
  fetchPage: (after: string | null) => Promise<KeysetPage<T>>;
  row: (item: T) => ReactNode;
}

/** One keyset list. A failed read is never shown as empty (INV-TRUTH-001). */
export function PagedList<T>({ queryKey, label, empty, fetchPage, row }: Props<T>) {
  const query = useInfiniteQuery({
    queryKey: [queryKey],
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
  });
  if (query.isPending) return <Skeleton aria-label={`Loading ${label}`} />;
  if (query.isError && !query.data) {
    const unavailable = apiErrorCode(query.error) === 'RELEASE.OPERATION.DISABLED';
    return (
      <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
        {unavailable ? "This is not available in your school's release." : 'Could not load. Try again.'}
      </Alert>
    );
  }
  const items = query.data.pages.flatMap((page) => page.items);
  return (
    <>
      {items.length === 0 ? <Typography>{empty}</Typography> : <List aria-label={label}>{items.map(row)}</List>}
      {query.isError && <Alert severity="error">Could not load. Try again.</Alert>}
      {query.hasNextPage && (
        <Button disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()} sx={{ minHeight: 48 }}>
          Load more
        </Button>
      )}
    </>
  );
}
