/**
 * Finance Dashboard Hooks
 * 
 * React Query hooks for finance reconciliation and reporting
 * (Complements existing useFees, usePayments, etc.)
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchUnreconciledPayments,
  fetchUnreconciledInvoices,
  fetchReconciliationHistory,
  fetchFinanceSummary,
  fetchPaymentsByMethod,
  fetchFeeCollectionByGrade,
  type ReconciliationRecord,
  type FinanceReportData,
  type PaymentSummary,
  type InvoiceSummary,
} from '@/lib/api/finance';

// Re-export types
export type { ReconciliationRecord, FinanceReportData, PaymentSummary, InvoiceSummary };

// Reconciliation
export function useUnreconciledPayments(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['unreconciled-payments', tenantId],
    queryFn: () => fetchUnreconciledPayments(tenantId!),
    enabled: !!tenantId,
  });
}

export function useUnreconciledInvoices(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['unreconciled-invoices', tenantId],
    queryFn: () => fetchUnreconciledInvoices(tenantId!),
    enabled: !!tenantId,
  });
}

export function useReconciliationHistory(tenantId: string | undefined, limit = 50) {
  return useQuery({
    queryKey: ['reconciliation-history', tenantId, limit],
    queryFn: () => fetchReconciliationHistory(tenantId!, limit),
    enabled: !!tenantId,
  });
}

// Reports
export function useFinanceSummary(tenantId: string | undefined, startDate: string, endDate: string) {
  return useQuery({
    queryKey: ['finance-summary', tenantId, startDate, endDate],
    queryFn: () => fetchFinanceSummary(tenantId!, startDate, endDate),
    enabled: !!tenantId && !!startDate && !!endDate,
  });
}

export function usePaymentsByMethod(tenantId: string | undefined, startDate: string, endDate: string) {
  return useQuery({
    queryKey: ['payments-by-method', tenantId, startDate, endDate],
    queryFn: () => fetchPaymentsByMethod(tenantId!, startDate, endDate),
    enabled: !!tenantId && !!startDate && !!endDate,
  });
}

export function useFeeCollectionByGrade(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['fee-collection-by-grade', tenantId],
    queryFn: () => fetchFeeCollectionByGrade(tenantId!),
    enabled: !!tenantId,
  });
}
