import { useState } from 'react';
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
