import { useInfiniteQuery } from '@tanstack/react-query';
import { readVoidedResults } from '@/lib/api/tvet/rule-publication';

export function useVoidedResults(requestId: string, organizationId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['tvet-rule-publication', 'voided-results', organizationId, requestId],
    queryFn: ({ pageParam }) => readVoidedResults(requestId, organizationId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    enabled,
  });
}
