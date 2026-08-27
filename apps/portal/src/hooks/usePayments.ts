import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';
import { useAuth } from '@/contexts/AuthContext';
import {
  classifyInfiniteFinanceFailure,
  financeNextPageParam,
  financeQueryAuthority,
  useAuthoritativeFinanceContinuation,
} from '@/hooks/finance-query-state';

/**
 * Hook to fetch payment plans for a student
 */
export function usePaymentPlans(studentId?: string) {
  return useQuery({
    queryKey: ['payment-plans', studentId],
    queryFn: async () => {
      return financialApi.fetchPaymentPlans(studentId);
    },
    enabled: !!studentId || studentId === undefined,
  });
}

/**
 * Hook to fetch active credit notes for a student
 */
export function useCreditNotes(studentId: string) {
  const { profile, roles, user } = useAuth();
  const queryClient = useQueryClient();
  const authority = financeQueryAuthority({ profile, roles, user });
  const queryKey = ['credit-notes', studentId, authority] as const;
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      financialApi.fetchCreditNotes(studentId, {
        limit: 25,
        ...(pageParam ? { after: pageParam } : {}),
      }),
    getNextPageParam: financeNextPageParam,
    enabled: Boolean(studentId && profile?.id && profile.tenant_id),
  });
  const pages = query.data?.pages;
  const continuation = useAuthoritativeFinanceContinuation(
    query,
    queryClient,
    queryKey,
    { generationBound: true },
  );
  const failure = classifyInfiniteFinanceFailure({
    error: query.error,
    generationBound: true,
    hasPages: Boolean(pages),
    isFetchNextPageError: query.isFetchNextPageError,
  });
  const snapshotConflict = failure.snapshotConflict || continuation.snapshotConflict;
  return {
    ...query,
    fetchNextPage: continuation.fetchNextPage,
    refetch: continuation.refetch,
    data: snapshotConflict
      ? undefined
      : pages?.flatMap((page) => page.data),
    total: snapshotConflict ? 0 : pages?.[0]?.meta.total ?? 0,
    loadMoreError: failure.continuationError ?? continuation.contractError,
    restartFromFirstPage: continuation.restartFromFirstPage,
    snapshotConflict,
    isError: failure.suppressQueryError ? false : query.isError,
    error: failure.suppressQueryError ? null : query.error,
  };
}

export function useApplyCreditNote(studentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: financialApi.applyCreditNote,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['credit-notes', studentId] }),
        queryClient.invalidateQueries({ queryKey: ['financial'] }),
        queryClient.invalidateQueries({ queryKey: ['invoices'] }),
      ]);
    },
  });
}
