/**
 * Fees - invoices, payments, reconciliation
 */

import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';
import { reconcilePayment } from '@/lib/api/finance';
import { useAuth } from '@/contexts/AuthContext';
import { logPaymentProcessing, logAuditEvent } from '@/lib/audit/auditLogger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { toast } from 'sonner';
import type { CreateInvoiceInput, RecordPaymentInput } from './types';
import {
    classifyInfiniteFinanceFailure,
    financeNextPageParam,
    financeQueryAuthority,
    useAuthoritativeFinanceContinuation,
} from '@/hooks/finance-query-state';

/**
 * Reconcile a payment with an invoice
 */
export function useReconcilePayment() {
    const queryClient = useQueryClient();

    return useMutation({
        // `amount` stays TEXT: ReconcilePaymentDto.amount is @IsExactMoney, which
        // rejects a JSON number (INV-MONEY-002).
        mutationFn: async ({ paymentId, invoiceId, amount }: { paymentId: string; invoiceId: string; amount: string }) => {
            return reconcilePayment(paymentId, invoiceId, amount);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['recent-invoices'] });
            queryClient.invalidateQueries({ queryKey: ['recent-payments'] });
            queryClient.invalidateQueries({ queryKey: ['payment-history'] });
            queryClient.invalidateQueries({ queryKey: ['finance-stats'] });
        },
    });
}

export function useCreateInvoice() {
    const queryClient = useQueryClient();
    const { profile, user } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateInvoiceInput) => {
            if (!profile?.id || !profile?.tenant_id || !user?.id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "invoices");

            const result = await financialApi.createInvoiceFromHook(input, user.id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "invoice.created",
                entityType: "invoice",
                entityId: result?.id,
                details: { studentId: input.student_id },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['fee-stats'] });
            queryClient.invalidateQueries({ queryKey: ['finance-stats'] });
        },
        onError: (error: Error) => {
            // A rejected create used to leave the dialog open with no explanation,
            // so finance staff could not tell that the invoice was never created.
            toast.error(`Failed to create invoice: ${error.message}`);
        },
    });
}

export function useInvoice(id: string) {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['invoice', id, profile?.tenant_id],
        queryFn: async () => {
            if (!id || !profile?.tenant_id) return null;
            return financialApi.fetchInvoiceById(id);
        },
        enabled: !!id && !!profile?.tenant_id,
    });
}

export function useInvoices(filters?: { status?: string; student_id?: string }) {
    const { profile, roles, user } = useAuth();
    const queryClient = useQueryClient();
    const authority = financeQueryAuthority({ profile, roles, user });
    const queryKey = ['invoices', filters, authority] as const;

    const query = useInfiniteQuery({
        queryKey,
        initialPageParam: undefined as string | undefined,
        queryFn: ({ pageParam }) => financialApi.fetchInvoicePage({
            status: filters?.status,
            student_id: filters?.student_id,
            limit: 100,
            after: pageParam,
        }),
        getNextPageParam: financeNextPageParam,
        enabled: !!profile?.tenant_id,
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
        data: snapshotConflict ? [] : pages?.flatMap((page) => page.data) ?? [],
        loadMoreError: failure.continuationError ?? continuation.contractError,
        restartFromFirstPage: continuation.restartFromFirstPage,
        snapshotConflict,
        // A continuation failure must not replace successfully loaded invoice
        // rows with the initial-load error state.
        isError: failure.suppressQueryError ? false : query.isError,
        error: failure.suppressQueryError ? null : query.error,
    };
}

export function useDeleteInvoice() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "invoices", id);

            // We use cancelInvoice as the delete action
            const result = await financialApi.cancelInvoice(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "invoice.cancelled",
                entityType: "invoice",
                entityId: id,
                details: { deleted: true },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['fee-stats'] });
            queryClient.invalidateQueries({ queryKey: ['finance-stats'] });
        }
    });
}

export function usePayments(filters?: { invoice_id?: string; payment_method?: string }) {
    const { profile, roles, user } = useAuth();
    const queryClient = useQueryClient();
    const authority = financeQueryAuthority({ profile, roles, user });
    const queryKey = ['payments', filters, authority] as const;
    const query = useInfiniteQuery({
        queryKey,
        initialPageParam: undefined as string | undefined,
        queryFn: ({ pageParam }) => financialApi.fetchPaymentsPage({
          method: filters?.payment_method,
          limit: 100,
          after: pageParam,
        }),
        getNextPageParam: financeNextPageParam,
        enabled: Boolean(profile?.id && profile.tenant_id),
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
      data: snapshotConflict ? [] : pages?.flatMap((page) => page.data) ?? [],
      loadMoreError: failure.continuationError ?? continuation.contractError,
      restartFromFirstPage: continuation.restartFromFirstPage,
      snapshotConflict,
      isError: failure.suppressQueryError ? false : query.isError,
      error: failure.suppressQueryError ? null : query.error,
    };
}

export function useRecordPayment() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: RecordPaymentInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "payments");

            const payment = await financialApi.recordPaymentFromHook(input);

            if (profile && payment) {
                await logPaymentProcessing(payment.id, input.invoice_id, input.amount, input.payment_method);
            }

            return payment;
        },
        onSuccess: (_payment, variables) => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['payment-history'] });
            queryClient.invalidateQueries({ queryKey: ['fee-stats'] });
            queryClient.invalidateQueries({ queryKey: ['finance-stats'] });
            // Prefix-match invalidation only hits keys sharing the exact first
            // element, so ['invoices'] never refreshes the single-invoice detail
            // (['invoice', id]) or its payment history (['invoice-payments', id]).
            // Invalidate both explicitly so the Invoice Detail page shows the new
            // balance/status immediately (prevents a stale double-record).
            queryClient.invalidateQueries({ queryKey: ['invoice', variables.invoice_id] });
            queryClient.invalidateQueries({ queryKey: ['invoice-payments', variables.invoice_id] });
        },
    });
}

export function useSendReceiptEmail() {
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ paymentId, email }: { paymentId: string; email: string }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "email_receipts");

            const result = await financialApi.sendReceiptEmail(paymentId, email);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "receipt.emailed",
                entityType: "payment",
                entityId: paymentId,
                details: { email },
            });

            return result;
        },
    });
}
