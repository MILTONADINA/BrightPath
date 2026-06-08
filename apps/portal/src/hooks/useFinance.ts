/**
 * Finance Hooks
 * 
 * React Query hooks for finance dashboard and related operations
 * Follows: Page Component → Custom Hook → API Function → Service Layer → Supabase
 */

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { format, subDays } from 'date-fns';
import {
  fetchFinanceSummary,
  fetchRecentInvoices,
  fetchRecentPayments,
  type FinanceReportData,
  type RecentInvoice,
  type RecentPayment,
} from '@/lib/api/finance';

// Query keys
const FINANCE_STATS_KEY = 'finance-stats';
const RECENT_INVOICES_KEY = 'recent-invoices';
const RECENT_PAYMENTS_KEY = 'recent-payments';

/**
 * Fetch finance statistics for dashboard
 */
export function useFinanceStats() {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  
  // Default to last 30 days
  const endDate = format(new Date(), 'yyyy-MM-dd');
  const startDate = format(subDays(new Date(), 30), 'yyyy-MM-dd');
  
  return useQuery({
    queryKey: [FINANCE_STATS_KEY, tenantId, startDate, endDate],
    queryFn: () => fetchFinanceSummary(tenantId!, startDate, endDate),
    enabled: !!tenantId,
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
import { 
  updatePayment, 
  fetchPayments as fetchPaymentsAPI
} from '@/lib/api/financial';

/**
 * Hook to reconcile an M-Pesa payment
 */
export function useReconcilePayment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ paymentId, receiptNumber }: { paymentId: string; receiptNumber: string }) => {
      if (!profile?.tenant_id) throw new Error("Tenant context missing");
      
      const updatedPayment = await updatePayment(paymentId, {
        payment_reference: receiptNumber,
        status: 'completed'
      });
      
      return updatedPayment;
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
