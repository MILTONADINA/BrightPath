import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Hook to fetch payment plans for a student
 */
export function usePaymentPlans(studentId?: string) {
  return useQuery({
    queryKey: ['payment-plans', studentId],
    queryFn: async () => {
      let query = supabase
        .from('payment_plans')
        .select(`
          *,
          student:students(full_name),
          installments:payment_installments(*)
        `)
        .order('created_at', { ascending: false });

      if (studentId) {
        query = query.eq('student_id', studentId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!studentId || studentId === undefined,
  });
}

/**
 * Hook to fetch installments for a payment plan
 */
export function useInstallments(planId: string) {
  return useQuery({
    queryKey: ['installments', planId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payment_installments')
        .select('*')
        .eq('payment_plan_id', planId)
        .order('installment_number', { ascending: true });

      if (error) throw error;
      return data;
    },
    enabled: !!planId,
  });
}

/**
 * Hook to fetch active credit notes for a student
 */
export function useCreditNotes(studentId: string) {
  return useQuery({
    queryKey: ['credit-notes', studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('credit_notes')
        .select('*')
        .eq('student_id', studentId)
        .eq('status', 'active')
        .gt('remaining_balance', 0)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
  });
}

/**
 * Hook to track overdue installments
 */
export function useOverdueInstallments() {
  return useQuery({
    queryKey: ['overdue-installments'],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      
      const { data, error } = await supabase
        .from('payment_installments')
        .select(`
          *,
          payment_plan:payment_plans(
            student:students(full_name, email)
          )
        `)
        .in('status', ['pending', 'partial'])
        .lt('due_date', today)
        .order('due_date', { ascending: true });

      if (error) throw error;
      return data;
    },
  });
}

/**
 * Hook to get payment statistics
 */
export function usePaymentStats(startDate?: Date, endDate?: Date) {
  return useQuery({
    queryKey: ['payment-stats', startDate, endDate],
    queryFn: async () => {
      const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = endDate || new Date();

      const { data: payments, error } = await supabase
        .from('payments')
        .select('amount, currency, status')
        .gte('payment_date', start.toISOString())
        .lte('payment_date', end.toISOString());

      if (error) throw error;

      const totalRevenue = payments
        .filter(p => p.status === 'completed')
        .reduce((sum, p) => sum + p.amount, 0);

      const totalRefunded = payments
        .filter(p => p.status === 'refunded')
        .reduce((sum, p) => sum + p.amount, 0);

      return {
        totalRevenue,
        totalRefunded,
        totalTransactions: payments.length,
        successRate: (payments.filter(p => p.status === 'completed').length / payments.length) * 100,
      };
    },
  });
}
