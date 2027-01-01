import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchPolicyReferences, type ReferenceKind } from '@/lib/api/learner-membership/policy-references';

export const referencesKey = (school: string, kind: ReferenceKind) => ['policy-references', school, kind] as const;

/** One kind of the acting school's references, newest first, a page at a time. */
export function usePolicyReferences(school: string, kind: ReferenceKind) {
  const query = useInfiniteQuery({
    queryKey: referencesKey(school, kind),
    queryFn: ({ pageParam }) => fetchPolicyReferences(kind, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  return { query, rows: query.data?.pages.flatMap((page) => page.data) ?? [] };
}
export type PolicyReferences = ReturnType<typeof usePolicyReferences>;
