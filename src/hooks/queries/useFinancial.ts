/**
 * React Query Hooks for Financial Operations
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    createInvoice,
    recordPayment,
    fetchStudentInvoices,
    fetchStudentPayments,
    getStudentFinancialSummary,
    fetchFeeStructures,
    type CreateInvoiceInput,
    type RecordPaymentInput,
} from '@/lib/api/financial';

// Query Keys
export const financialKeys = {
    all: ['financial'] as const,
    invoices: (studentId: string) => [...financialKeys.all, 'invoices', studentId] as const,
    payments: (studentId: string) => [...financialKeys.all, 'payments', studentId] as const,
    summary: (studentId: string) => [...financialKeys.all, 'summary', studentId] as const,
    feeStructures: (academicYearId?: string, gradeLevelId?: string) =>
        [...financialKeys.all, 'fees', academicYearId, gradeLevelId] as const,
};

/**
 * Fetch student invoices
 */
export function useStudentInvoices(studentId: string) {
    return useQuery({
        queryKey: financialKeys.invoices(studentId),
        queryFn: () => fetchStudentInvoices(studentId),
        enabled: !!studentId,
    });
}

/**
 * Fetch student payments
 */
export function useStudentPayments(studentId: string) {
    return useQuery({
        queryKey: financialKeys.payments(studentId),
        queryFn: () => fetchStudentPayments(studentId),
        enabled: !!studentId,
    });
}

/**
 * Fetch student financial summary
 */
export function useStudentFinancialSummary(studentId: string) {
    return useQuery({
        queryKey: financialKeys.summary(studentId),
        queryFn: () => getStudentFinancialSummary(studentId),
        enabled: !!studentId,
        staleTime: 5 * 60 * 1000, // 5 minutes
    });
}

/**
 * Fetch fee structures
 */
export function useFeeStructures(academicYearId?: string, gradeLevelId?: string) {
    return useQuery({
        queryKey: financialKeys.feeStructures(academicYearId, gradeLevelId),
        queryFn: () => fetchFeeStructures(academicYearId, gradeLevelId),
    });
}

/**
 * Create invoice
 */
export function useCreateInvoice() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: CreateInvoiceInput) => createInvoice(input, user?.id || ''),
        onSuccess: (_, variables) => {
            // Invalidate student invoices and summary
            queryClient.invalidateQueries({
                queryKey: financialKeys.invoices(variables.student_id)
            });
            queryClient.invalidateQueries({
                queryKey: financialKeys.summary(variables.student_id)
            });
        },
    });
}

/**
 * Record payment
 */
export function useRecordPayment() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: RecordPaymentInput) => recordPayment(input, user?.id || ''),
        onSuccess: (_, variables) => {
            // Invalidate payments, invoices, and summary
            queryClient.invalidateQueries({
                queryKey: financialKeys.payments(variables.student_id)
            });
            queryClient.invalidateQueries({
                queryKey: financialKeys.invoices(variables.student_id)
            });
            queryClient.invalidateQueries({
                queryKey: financialKeys.summary(variables.student_id)
            });
        },
    });
}
