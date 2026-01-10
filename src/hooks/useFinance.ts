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
// Re-export types for convenience
export type { FinanceReportData, RecentInvoice, RecentPayment };

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

/**
 * Hook to reconcile an M-Pesa payment
 */
export function useReconcilePayment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ paymentId, receiptNumber }: { paymentId: string; receiptNumber: string }) => {
      // Placeholder for reconciliation logic
      const { data: updatedPayment, error } = await supabase
        .from('payments')
        .update({ 
           payment_reference: receiptNumber, 
           status: 'completed' 
        })
        .eq('id', paymentId)
        .eq('tenant_id', profile?.tenant_id)
        .select()
        .single();
        
      if (error) throw error;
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
         
         let query = supabase
           .from('payments')
           .select(`
             *,
             students (
               id,
               admission_number,
               profiles (full_name)
             ),
             invoices (
               invoice_number
             )
           `)
           .eq('tenant_id', profile.tenant_id);
           
         if (options?.status) {
             const statuses = options.status.split(',');
             if (statuses.length > 1) {
                 query = query.in('status', statuses);
             } else {
                 query = query.eq('status', options.status);
             }
         }
         
         if (options?.method) {
             query = query.eq('payment_method', options.method);
         }
         
         const { data, error } = await query.order('payment_date', { ascending: false });
         if (error) throw error;
         return data || [];
     },
     enabled: !!profile?.tenant_id
  });
}
