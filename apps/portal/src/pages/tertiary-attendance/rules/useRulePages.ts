/** A paged list of one school; the school is part of the cache key. */
import { useInfiniteQuery } from '@tanstack/react-query';
import { readRules, type Page } from './ruleApi';

export function useRulePages<T>(
  key: 'programmes' | 'versions' | 'engagement',
  params: Record<string, string | undefined> & { organization_id: string },
  enabled: boolean
) {
  const query = useInfiniteQuery({
    queryKey: ['tertiary-rules', key, params],
    enabled,
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      readRules<Page<T>>(key, { ...params, limit: 100, cursor: pageParam }),
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
  return { ...query, rows: query.data?.pages.flatMap((page) => page.data) ?? [] };
}
