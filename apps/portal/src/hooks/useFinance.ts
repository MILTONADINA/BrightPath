/**
 * Finance Hooks
 * 
 * React Query hooks for finance dashboard and related operations
 * Follows: Page Component → Custom Hook → API Function → Service Layer → Supabase
 */

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { subDays } from 'date-fns';
import {
  fetchFinanceSummary,
  fetchRecentInvoices,
  fetchRecentPayments,
  type FinanceReportData,
  type RecentInvoice,
  type RecentPayment,
} from '@/lib/api/finance';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { dbDateToLocalDate, localDateLabel } from '@/lib/db-calendar-date';
import { tenantToday } from '@/lib/date/tenant-day';

// Query keys
const FINANCE_STATS_KEY = 'finance-stats';
const RECENT_INVOICES_KEY = 'recent-invoices';
const RECENT_PAYMENTS_KEY = 'recent-payments';

export function financeDateRange(timezone: string, instant?: Date) {
  const endDate = tenantToday(timezone, instant);
  const endLocal = dbDateToLocalDate(endDate)!;
  return { startDate: localDateLabel(subDays(endLocal, 30))!, endDate };
}

/**
 * Fetch finance statistics for dashboard
 */
export function useFinanceStats() {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const { locale, isLoading: configLoading } = useTenantConfig();
  
  // INV-TIME-001: finance summary ranges filter invoice/payment DATE columns;
  // anchor the last-30-day window on the tenant calendar, never the device day.
  const { startDate, endDate } = configLoading
    ? { startDate: '', endDate: '' }
    : financeDateRange(locale.timezone);
  
  return useQuery({
    queryKey: [FINANCE_STATS_KEY, tenantId, startDate, endDate],
    queryFn: () => fetchFinanceSummary(tenantId!, startDate, endDate),
    enabled: !!tenantId && !!startDate && !!endDate,
  });
}

/**
 * Fetch recent invoices for dashboard
 * Uses API layer instead of direct Supabase calls
 */
export function useRecentInvoices(limit = 10) {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  
  return useQuery<RecentInvoice[]>({
    queryKey: [RECENT_INVOICES_KEY, tenantId, limit],
    queryFn: () => fetchRecentInvoices(tenantId!, limit),
    enabled: !!tenantId,
  });
}

/**
 * Fetch recent payments for dashboard
 * Uses API layer instead of direct Supabase calls
 */
export function useRecentPayments(limit = 10) {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  
  return useQuery<RecentPayment[]>({
    queryKey: [RECENT_PAYMENTS_KEY, tenantId, limit],
    queryFn: () => fetchRecentPayments(tenantId!, limit),
    enabled: !!tenantId,
  });
}

// Re-export types for convenience
export type { FinanceReportData, RecentInvoice, RecentPayment };

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { fetchPayments as fetchPaymentsAPI } from '@/lib/api/financial';
import { reconcilePayment as reconcilePaymentApi } from '@/lib/api/bursar';

/**
 * Hook to reconcile an M-Pesa payment.
 *
 * Uses the CANONICAL transition `POST /finance/payments/:id/reconcile`, never
 * the generic `PATCH /finance/payments/:id`. Three concrete reasons:
 *  1. Roles — the generic PATCH is Roles(ADMIN, FINANCE); the reconcile route is
 *     Roles(ADMIN, FINANCE, BURSAR). This page is granted to bursar and
 *     university_bursar (which normalises to BURSAR), so the PATCH 403'd exactly
 *     the staff the workflow was designed for.
 *  2. State guard — reconcile accepts only `pending` and rejects any other
 *     status; the generic PATCH would happily promote a `processing` (STK push
 *     still in flight) payment straight to `completed`.
 *  3. Concurrency — reconcile claims the pending→completed transition with a
 *     status-guarded compare-and-set, so a second staff member submitting a
 *     different receipt for the same payment gets the already-reconciled result
 *     instead of silently overwriting the winning receipt.
 */
export function useReconcilePayment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ paymentId, receiptNumber }: { paymentId: string; receiptNumber: string }) => {
      if (!profile?.tenant_id) throw new Error("Tenant context missing");

      return reconcilePaymentApi(paymentId, receiptNumber);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [RECENT_PAYMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: ['payments'] }); 
      toast.success("Payment reconciled successfully");
    },
    onError: (error: Error) => {
      toast.error(`Reconciliation failed: ${error.message}`);
    }
  });
}

/**
 * Hook for payments general query 
 */
export function usePayments(options?: { status?: string, method?: string }) {
  const { profile } = useAuth();
  
  return useQuery({
     queryKey: ['payments', profile?.tenant_id, options],
     queryFn: async () => {
         if (!profile?.tenant_id) return [];
         
         const params: Record<string, string> = {};
         if (options?.status) params.status = options.status;
         // Backend reads @Query('method') — match the param name exactly.
         if (options?.method) params.method = options.method;

         const b = await fetchPaymentsAPI(params);
         // The list endpoint may return a bare array or a paginated
         // { data, meta } envelope — normalise to an array.
         return Array.isArray(b) ? b : (b?.data ?? []);
     },
     enabled: !!profile?.tenant_id
  });
}
