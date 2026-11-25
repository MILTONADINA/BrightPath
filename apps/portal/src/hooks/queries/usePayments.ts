/**
 * React Query Hooks for Payments - with authorization
 */

import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as financialApi from '@/lib/api/financial';
import type { LedgerRefundRequestInput } from '@/lib/api/financial/ledger-refund-wire';
import { classifyLedgerRefundFailure } from '@/lib/api/financial/ledger-refund-failure';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { trackEvent } from '@/lib/posthog';
import {
    classifyInfiniteFinanceFailure,
    financeNextPageParam,
    financeQueryAuthority,
    useAuthoritativeFinanceContinuation,
} from '@/hooks/finance-query-state';

// Queries
export function usePaymentPlans(studentId?: string) {
  return useQuery({ queryKey: ['payment-plans', studentId], queryFn: () => financialApi.fetchPaymentPlans(studentId) });
}

export function usePayments(filters?: { studentId?: string; startDate?: string; endDate?: string }) {
  return useQuery({ queryKey: ['payments', filters], queryFn: () => financialApi.fetchPayments(filters) });
}

export function useOverduePayments() {
  return useQuery({ queryKey: ['overdue-payments'], queryFn: financialApi.fetchOverduePayments });
}

export function usePaymentStats(startDate?: Date, endDate?: Date, timezone?: string) {
  const hasWindow = Boolean(startDate || endDate);
  return useQuery({
    queryKey: ['payment-stats', startDate?.toISOString(), endDate?.toISOString(), timezone],
    enabled: !hasWindow || Boolean(timezone),
    queryFn: () => financialApi.getPaymentStats(startDate, endDate, timezone),
  });
}

// Mutations
export function useRecordPayment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (payment: Parameters<typeof financialApi.recordPayment>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "payments");
      const result = await financialApi.recordPayment(payment, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "payment.recorded", entityType: "payment", entityId: result?.id, details: { amount: payment.amount, studentId: payment.student_id } });
      return result;
    },
    onSuccess: (_result, variables) => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payments'] }),
        queryClient.invalidateQueries({ queryKey: ['invoices'] }),
      ]);
      toast.success('Payment recorded');
      // SG-8 product funnel: a payment was recorded. RecordPaymentInput
      // carries no currency field, so report the tenant-default placeholder.
      trackEvent('payment_created', {
        amount: variables.amount,
        currency: 'tenant_default',
        gateway: variables.payment_method,
      });
    },
    onError: (error: Error) => { toast.error(error.message || 'Failed to record payment'); },
  });
}

export function useRefundPayment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (
      request: LedgerRefundRequestInput & { amount: string },
    ) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "payments", request.paymentId);
      const { amount, ...input } = request;
      const result = await financialApi.requestMeasuredRefund(input, amount);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "refund.requested", entityType: "payment", entityId: request.paymentId, details: { reason: request.reason, destination: request.destinationKind, refundId: result.id } });
      return result;
    },
    onSuccess: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payments'] }),
        queryClient.invalidateQueries({ queryKey: ['refunds'] }),
      ]);
      toast.success('Refund requested');
    },
    onError: (error: Error) => {
      toast.error(classifyLedgerRefundFailure(error, { effectful: true }).message);
    },
  });
}

// ============================================================================
// REFUNDS
// ============================================================================

export function useRefunds(
    params?: Parameters<typeof financialApi.fetchRefunds>[0],
) {
    const { profile, roles, user } = useAuth();
    const queryClient = useQueryClient();
    const authority = financeQueryAuthority({ profile, roles, user });
    const queryKey = ['refunds', params, authority] as const;
    const query = useInfiniteQuery({
        queryKey,
        initialPageParam: undefined as string | undefined,
        queryFn: ({ pageParam }) => financialApi.fetchRefunds({
            limit: params?.limit ?? 25,
            ...(params?.status ? { status: params.status } : {}),
            ...(pageParam ? { after: pageParam } : {}),
        }),
        getNextPageParam: financeNextPageParam,
        enabled: Boolean(profile?.id && profile.tenant_id),
        staleTime: 5 * 60 * 1000,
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
        loadMoreError: failure.continuationError ?? continuation.contractError,
        restartFromFirstPage: continuation.restartFromFirstPage,
        snapshotConflict,
        // A failed continuation retains every successful page. Do not turn
        // that recoverable page error into an initial-load failure.
        isError: failure.suppressQueryError ? false : query.isError,
        error: failure.suppressQueryError ? null : query.error,
    };
}

export function useApproveRefund() {
    const queryClient = useQueryClient();
    const { profile } = useAuth(); // Assuming profile has necessary ID, or we fetch user insidefn

    return useMutation({
        mutationFn: async (refundId: string) => {
            if (!profile?.id) throw new Error("Not authenticated");
            // Check permission if needed
            // await requirePermission(profile.id, "approve", "refunds"); // Add permission check if 'refunds' resource exists

            // approved_by is derived SERVER-SIDE from req.user.sub by the backend
            // (POST /finance/refunds/:id/approve) — never trust a client-supplied
            // actor id, so we pass only the refund id here.
            await financialApi.approveRefund(refundId);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "refund.approved",
                entityType: "refund",
                entityId: refundId,
                details: { approved: true }
            });
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['refunds'] });
            toast.success('Refund approved');
        },
        onError: (error: Error) => {
            toast.error(classifyLedgerRefundFailure(error, { effectful: true }).message);
        },
    });
}

export function useRejectRefund() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (refundId: string) => {
            if (!profile?.id) throw new Error("Not authenticated");
            // Check permission
            // await requirePermission(profile.id, "reject", "refunds");

            await financialApi.rejectRefund(refundId);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "refund.rejected",
                entityType: "refund",
                entityId: refundId,
                details: { rejected: true }
            });
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['refunds'] });
            toast.success('Refund rejected');
        },
        onError: (error: Error) => {
            toast.error(classifyLedgerRefundFailure(error, { effectful: true }).message);
        },
    });
}

/**
 * Confirm a refund the ledger already applied. This is read-only: it never
 * performs the approval transition, and the server answers 409 while the
 * refund is still `requested`.
 */
export function useConfirmRefund() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (refundId: string) => {
            if (!profile?.id || !profile.tenant_id) throw new Error("Not authenticated");
            const result = await financialApi.confirmAppliedRefund(refundId);
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "refund.applied.confirmed",
                entityType: "refund",
                entityId: refundId,
                details: { status: result.status },
            });
            return result;
        },
        onSuccess: () => {
            void Promise.all([
              queryClient.invalidateQueries({ queryKey: ['refunds'] }),
              queryClient.invalidateQueries({ queryKey: ['payments'] }),
              queryClient.invalidateQueries({ queryKey: ['invoices'] }),
              queryClient.invalidateQueries({ queryKey: ['credit-notes'] }),
            ]);
            toast.success('Refund confirmed as applied');
        },
        onError: (error: Error) => {
            toast.error(classifyLedgerRefundFailure(error, { effectful: true }).message);
        },
    });
}

// ============================================================================
// TENANT PAYMENTS
// ============================================================================

export function useTenantPayments() {
    return useQuery({
        queryKey: ['tenant-payments'],
        queryFn: financialApi.fetchTenantPayments, // ensure this fn exists on financialApi export
        staleTime: 5 * 60 * 1000,
    });
}

export function usePaymentHistory(filters?: { method?: string; status?: string }) {
    return useQuery({
        queryKey: ['payment-history', filters],
        queryFn: () => financialApi.fetchPaymentHistory(filters),
        staleTime: 5 * 60 * 1000,
    });
}
