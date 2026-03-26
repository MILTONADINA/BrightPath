import { useQuery } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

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
 * Hook to fetch installments for a payment plan
 */
export function useInstallments(planId: string) {
  return useQuery({
    queryKey: ['installments', planId],
    queryFn: async () => {
      return financialApi.fetchInstallments(planId);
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
      return financialApi.fetchCreditNotes(studentId);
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
      return financialApi.fetchOverdueInstallments();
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
      return financialApi.fetchPaymentStats(start, end);
    },
  });
}
