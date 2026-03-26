import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';
import { reconcilePayment } from '@/lib/api/finance';
import { useAuth } from '@/contexts/AuthContext';
import { logPaymentProcessing } from '@/lib/audit/auditLogger';
import { prodConsole } from '@/lib/production-logger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// Re-export finance dashboard hooks for backwards compatibility
// (Some files now import these from useFees after bulk import fix)
export { useFinanceStats, useRecentInvoices, useRecentPayments } from './useFinance';
export { useStudentFeeSummaryDashboard as useStudentFeeSummary } from './useStudents';

/**
 * Reconcile a payment with an invoice
 * Uses finance API for proper service layer separation
 */
export function useReconcilePayment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ paymentId, invoiceId, amount }: { paymentId: string; invoiceId: string; amount: number }) => {
            return reconcilePayment(paymentId, invoiceId, amount);
        },
        onSuccess: () => {
            // Invalidate relevant queries
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['recent-invoices'] });
            queryClient.invalidateQueries({ queryKey: ['recent-payments'] });
            queryClient.invalidateQueries({ queryKey: ['finance-stats'] });
        },
    });
}

// Use types from the API layer
type FeeStructureRow = financialApi.FeeStructure;
type FeeStructureInsert = financialApi.FeeStructureInsert;

export interface Fee {
    id: string;
    name: string;
    amount: number;
    category: string;
    [key: string]: unknown;
}

export interface CreateInvoiceInput {
    invoice: {
        student_id: string;
        due_date: string;
        tenant_id: string;
        school_id: string;
        term_id?: string;
        academic_year_id: string;
    };
    items: Array<{
        description: string;
        amount: number;
        quantity: number;
        fee_id?: string;
    }>;
}

export interface RecordPaymentInput {
    invoice_id: string;
    student_id: string;
    amount: number;
    payment_method: string;
    status?: string;
    payment_reference?: string;
}

export interface FeeStructure extends FeeStructureRow {
    description?: string;
}

export interface AcademicYear {
    id: string;
    name: string;
    is_current: boolean;
}

export interface FeeStats {
    totalInvoiced: number;
    totalCollected: number;
    totalOutstanding: number;
    collectionRate: number;
    invoiceCount: number;
    paidInvoices: number;
    pendingInvoices: number;
    overdueInvoices: number;
}

// ACADEMIC YEARS
export function useAcademicYearsDirect() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['academic-years-direct', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            try {
                return await financialApi.fetchAcademicYears(profile.tenant_id);
            } catch (error) {
                prodConsole.error("Error fetching academic years:", error);
                return [];
            }
        },
        enabled: !!profile?.tenant_id,
    });
}

// FEE STRUCTURES
export function useFeeStructures() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['fee-structures', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            try {
                const data = await financialApi.fetchFeeStructures();
                return (data || []).map(d => ({ ...d, description: d.name })) as FeeStructure[];
            } catch (error) {
                prodConsole.error("Error fetching fee_structures:", error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
}

export function useCreateFeeStructure() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (data: Omit<FeeStructureInsert, 'tenant_id'>) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            if (!data.academic_year_id) throw new Error("Academic Year ID is required");

            await requirePermission(profile.id, "create", "fee_structures");

            const result = await financialApi.createFeeStructure({
                academic_year_id: data.academic_year_id,
                name: data.name,
                category: data.category as financialApi.FeeStructure['category'],
                amount: data.amount,
                billing_frequency: data.billing_frequency as financialApi.FeeStructure['billing_frequency'],
                grade_level_id: data.grade_level_id ?? undefined,
                is_mandatory: data.is_mandatory ?? undefined,
            });

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "fee_structure.created",
                entityType: "fee_structure",
                entityId: result?.id,
                details: { name: data.name, category: data.category },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

export function useUpdateFeeStructure() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<FeeStructureRow> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "fee_structures", id);

            const result = await financialApi.updateFeeStructure(id, data as Partial<financialApi.CreateFeeStructureInput>);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "fee_structure.updated",
                entityType: "fee_structure",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

export function useDeleteFeeStructure() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "fee_structures", id);

            await financialApi.deleteFeeStructure(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "fee_structure.deleted",
                entityType: "fee_structure",
                entityId: id,
                details: { deleted: true },
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

// Aliases for backwards compatibility
export const useFeeProfiles = useFeeStructures;
export const useCreateFeeProfile = useCreateFeeStructure;
export const useUpdateFeeProfile = useUpdateFeeStructure;
export const useDeleteFeeProfile = useDeleteFeeStructure;
export const useFees = useFeeStructures;

// FEE STATISTICS
export function useFeeStats() {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['fee-stats', profile?.tenant_id],
        queryFn: async (): Promise<FeeStats> => {
            if (!profile?.tenant_id) {
                return { totalInvoiced: 0, totalCollected: 0, totalOutstanding: 0, collectionRate: 0, invoiceCount: 0, paidInvoices: 0, pendingInvoices: 0, overdueInvoices: 0 };
            }
            return financialApi.getFeeStats(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
    });
}

// INVOICES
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
                details: { studentId: input.invoice.student_id },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['fee-stats'] });
        },
    });
}

export function useInvoice(id: string) {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['invoice', id, profile?.tenant_id],
        queryFn: async () => {
            if (!id || !profile?.tenant_id) return null;
            return financialApi.fetchInvoiceById(id, profile.tenant_id);
        },
        enabled: !!id && !!profile?.tenant_id,
    });
}

export function useInvoices(filters?: { status?: string; student_id?: string }) {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['invoices', profile?.tenant_id, filters],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            return financialApi.fetchInvoices(profile.tenant_id, filters) || [];
        },
        enabled: !!profile?.tenant_id,
    });
}

export function useDeleteInvoice() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "invoices", id);

            // We use cancelInvoice as the delete action
            const result = await financialApi.cancelInvoice(id, profile.tenant_id);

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
        }
    });
}

// PAYMENTS
export function usePayments(filters?: { invoice_id?: string; payment_method?: string }) {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['payments', profile?.tenant_id, filters],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            return financialApi.fetchPayments(profile.tenant_id, filters) || [];
        },
        enabled: !!profile?.tenant_id,
    });
}

export function useRecordPayment() {
    const queryClient = useQueryClient();
    const { profile, user } = useAuth();

    return useMutation({
        mutationFn: async (input: RecordPaymentInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "payments");

            const payment = await financialApi.recordPaymentFromHook(input, profile.tenant_id, user?.id);

            if (profile && payment) {
                await logPaymentProcessing(payment.id, input.invoice_id, input.amount, input.payment_method);
            }

            return payment;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['fee-stats'] });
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

// Re-export PDF generation hook for backwards compatibility
export { useGenerateReceiptPDF } from './usePdf';

// FINANCE EXPORT HOOKS (for FinanceReports page)
export function useFinanceExportInvoices(dateRange?: { start?: string; end?: string }) {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['finance-export-invoices', profile?.school_id, dateRange?.start, dateRange?.end],
        queryFn: async () => {
            if (!profile?.school_id) return [];
            return financialApi.fetchInvoicesForExport(profile.school_id, dateRange) || [];
        },
        enabled: !!profile?.school_id,
    });
}

export function useFinanceExportPayments(dateRange?: { start?: string; end?: string }) {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['finance-export-payments', profile?.school_id, dateRange?.start, dateRange?.end],
        queryFn: async () => {
            if (!profile?.school_id) return [];
            return financialApi.fetchPaymentsForExport(profile.school_id, dateRange) || [];
        },
        enabled: !!profile?.school_id,
    });
}

// STATEMENT HOOKS
export function useStudentStatement(studentId: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['student-statement', studentId, profile?.school_id],
        queryFn: async () => {
            if (!studentId || !profile?.school_id) return null;
            return financialApi.fetchStudentStatement(studentId);
        },
        enabled: !!studentId && !!profile?.school_id,
    });
}

export function useStudentsForStatements() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['students-for-statements', profile?.school_id],
        queryFn: async () => {
            if (!profile?.school_id) return [];
            return financialApi.fetchStudentsForStatements(profile.school_id);
        },
        enabled: !!profile?.school_id,
    });
}
