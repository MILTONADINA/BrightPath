/**
 * Keyset-paginated list read for the activity panels (feature 03 API
 * Requirements: `limit` <= 100, `has_more`, `next_cursor`). One bounded page
 * is fetched at a time; the panel never renders an unbounded roster.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useQuery } from '@tanstack/react-query';
import {
  ACTIVITY_LIST_DEFAULT,
  isDeniedError,
  type ActivityListPage,
  type ActivityListQuery,
} from './activitiesApi';

type Fetcher<T> = (query: ActivityListQuery) => Promise<ActivityListPage<T>>;

export function useCursorList<T>(
  key: string,
  fetcher: Fetcher<T>,
  filter: Omit<ActivityListQuery, 'cursor' | 'limit'>,
) {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const cursor = cursors[cursors.length - 1];
  const query = useQuery({
    queryKey: ['activities', key, filter, cursor],
    queryFn: () => fetcher({ ...filter, cursor, limit: ACTIVITY_LIST_DEFAULT }),
    retry: false,
  });
  const denied = query.isError && isDeniedError(query.error);
  return {
    query,
    denied,
    rows: query.data?.data ?? [],
    pageNumber: cursors.length,
    hasPrevious: cursors.length > 1,
    hasNext: Boolean(query.data?.has_more && query.data.next_cursor),
    next: () => {
      const nextCursor = query.data?.next_cursor;
      if (nextCursor) setCursors((prev) => [...prev, nextCursor]);
    },
    previous: () => setCursors((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev)),
    restart: () => setCursors([null]),
  };
}

export function CursorPager(props: {
  pageNumber: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  if (!props.hasPrevious && !props.hasNext) return null;
  return (
    <Box
      component="nav"
      aria-label={`Page ${props.pageNumber}`}
      sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, p: 2 }}
    >
      <Button size="small" onClick={props.onPrevious} disabled={!props.hasPrevious}>
        Previous page
      </Button>
      <Button size="small" onClick={props.onNext} disabled={!props.hasNext}>
        Next page
      </Button>
    </Box>
  );
}
