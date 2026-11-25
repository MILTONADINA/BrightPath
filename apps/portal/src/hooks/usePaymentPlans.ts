/**
 * Payment Plans Hook
 * Manages installment payment plans for students
 *
 * Read-only: plan creation and installment marking are gone from the portal
 * because FR-028 disposes POST /finance/payment-plans and
 * PATCH /finance/payment-plans/:planId/installments/:installmentId as DISABLED.
 */

import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import {
  classifyInfiniteFinanceFailure,
  financeNextPageParam,
  financeQueryAuthority,
  useAuthoritativeFinanceContinuation,
} from "@/hooks/finance-query-state";

// Re-export types from API
export type { PaymentPlan } from "@/lib/api/financial";

export function usePaymentPlans(studentId?: string) {
  const { profile, roles, user } = useAuth();
  const queryClient = useQueryClient();
  const authority = financeQueryAuthority({ profile, roles, user });
  const detailedQueryKey = ["payment-plans", "detailed", authority] as const;

  const studentPlans = useQuery({
    queryKey: ["payment-plans", studentId, authority],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return financialApi.fetchPaymentPlans(studentId);
    },
    enabled: !!profile?.tenant_id && !!studentId,
  });
  const detailedPlans = useInfiniteQuery({
    queryKey: detailedQueryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => financialApi.fetchPaymentPlansWithDetails({
      limit: 20,
      ...(pageParam ? { after: pageParam } : {}),
    }),
    getNextPageParam: financeNextPageParam,
    enabled: !!profile?.tenant_id && !studentId,
  });
  const detailedPages = detailedPlans.data?.pages;
  const continuation = useAuthoritativeFinanceContinuation(
    detailedPlans,
    queryClient,
    detailedQueryKey,
    { generationBound: true },
  );
  const failure = classifyInfiniteFinanceFailure({
    error: detailedPlans.error,
    generationBound: true,
    hasPages: Boolean(detailedPages),
    isFetchNextPageError: detailedPlans.isFetchNextPageError,
  });
  const snapshotConflict = failure.snapshotConflict || continuation.snapshotConflict;

  return {
    plans: studentId
      ? studentPlans.data ?? []
      : snapshotConflict
        ? []
        : detailedPages?.flatMap((page) => page.data) ?? [],
    totalPlans: studentId
      ? studentPlans.data?.length ?? 0
      : snapshotConflict ? 0 : detailedPages?.[0]?.meta.total ?? 0,
    statusCounts: studentId
      ? undefined
      : snapshotConflict ? undefined : detailedPages?.[0]?.meta.statusCounts,
    hasMorePlans: studentId ? false : detailedPlans.hasNextPage,
    isLoadingMorePlans: detailedPlans.isFetchingNextPage,
    loadMorePlans: continuation.fetchNextPage,
    loadMoreError: studentId
      ? null
      : failure.continuationError ?? continuation.contractError,
    restartFromFirstPage: continuation.restartFromFirstPage,
    snapshotConflict: studentId ? false : snapshotConflict,
    isLoading: studentId ? studentPlans.isLoading : detailedPlans.isLoading,
    // A failed continuation retains prior pages. Keep those rows visible and
    // expose the page failure separately so the caller can retry in place.
    error: studentId
      ? studentPlans.error
      : failure.suppressQueryError
        ? null
        : detailedPlans.error,
  };
}
