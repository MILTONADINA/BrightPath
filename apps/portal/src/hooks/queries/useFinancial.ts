/**
 * React Query Hooks for Financial Operations - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { createInvoice, recordPayment, fetchStudentInvoices, fetchStudentPayments, getStudentFinancialSummary, fetchFeeStructures, createFeeStructure, updateFeeStructure, deleteFeeStructure, getFeeStats, cancelInvoice, updateInvoice, type CreateInvoiceInput, type RecordPaymentInput, type CreateFeeStructureInput } from '@/lib/api/financial';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export const financialKeys = {
  all: ['financial'] as const,
  invoices: (studentId: string) => [...financialKeys.all, 'invoices', studentId] as const,
  payments: (studentId: string) => [...financialKeys.all, 'payments', studentId] as const,
  summary: (studentId: string) => [...financialKeys.all, 'summary', studentId] as const,
  feeStructures: (academicYearId?: string, gradeLevelId?: string) => [...financialKeys.all, 'fees', academicYearId, gradeLevelId] as const,
  stats: () => [...financialKeys.all, 'stats'] as const,
};

// Queries
export function useStudentInvoices(studentId: string) { return useQuery({ queryKey: financialKeys.invoices(studentId), queryFn: () => fetchStudentInvoices(studentId), enabled: !!studentId }); }
export function useStudentPayments(studentId: string) { return useQuery({ queryKey: financialKeys.payments(studentId), queryFn: () => fetchStudentPayments(studentId), enabled: !!studentId }); }
export function useStudentFinancialSummary(studentId: string) { return useQuery({ queryKey: financialKeys.summary(studentId), queryFn: () => getStudentFinancialSummary(studentId), enabled: !!studentId, staleTime: 5 * 60 * 1000 }); }
export function useFeeStructures(academicYearId?: string, gradeLevelId?: string) { return useQuery({ queryKey: financialKeys.feeStructures(academicYearId, gradeLevelId), queryFn: () => fetchFeeStructures(academicYearId, gradeLevelId) }); }
export function useFeeStats() { const { profile } = useAuth(); return useQuery({ queryKey: financialKeys.stats(), queryFn: () => getFeeStats(profile?.tenant_id || ''), enabled: !!profile?.tenant_id, staleTime: 5 * 60 * 1000 }); }

// Invoice Mutations
export function useCreateInvoice() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: CreateInvoiceInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "invoices");
      const result = await createInvoice(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice.created", entityType: "invoice", entityId: result?.id, details: { studentId: input.student_id, totalAmount: input.total_amount } });
      return result;
    },
    onSuccess: async (_, variables) => { await Promise.all([queryClient.invalidateQueries({ queryKey: financialKeys.invoices(variables.student_id) }), queryClient.invalidateQueries({ queryKey: financialKeys.summary(variables.student_id) }), queryClient.invalidateQueries({ queryKey: financialKeys.stats() })]); },
  });
}

export function useUpdateInvoice() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ invoiceId, data }: { invoiceId: string; data: { due_date?: string; notes?: string } }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "invoices", invoiceId);
      const result = await updateInvoice(invoiceId, profile.tenant_id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice.updated", entityType: "invoice", entityId: invoiceId, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: financialKeys.all }); },
  });
}

export function useCancelInvoice() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (invoiceId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "invoices", invoiceId);
      const result = await cancelInvoice(invoiceId, profile.tenant_id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "invoice.cancelled", entityType: "invoice", entityId: invoiceId, details: { cancelled: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: financialKeys.all }); },
  });
}

export function useRecordPayment() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: RecordPaymentInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "payments");
      const result = await recordPayment(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "payment.recorded", entityType: "payment", entityId: result?.id, details: { studentId: input.student_id, amount: input.amount } });
      return result;
    },
    onSuccess: async (_, variables) => { await Promise.all([queryClient.invalidateQueries({ queryKey: financialKeys.payments(variables.student_id) }), queryClient.invalidateQueries({ queryKey: financialKeys.invoices(variables.student_id) }), queryClient.invalidateQueries({ queryKey: financialKeys.summary(variables.student_id) }), queryClient.invalidateQueries({ queryKey: financialKeys.stats() })]); },
  });
}

// Fee Structure Mutations
export function useCreateFeeStructure() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: CreateFeeStructureInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "fee_structures");
      const result = await createFeeStructure(input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "fee_structure.created", entityType: "fee_structure", entityId: result?.id, details: { feeName: input.fee_name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: financialKeys.all }); },
  });
}

export function useUpdateFeeStructure() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CreateFeeStructureInput> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "fee_structures", id);
      const result = await updateFeeStructure(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "fee_structure.updated", entityType: "fee_structure", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: financialKeys.all }); },
  });
}

export function useDeleteFeeStructure() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "fee_structures", id);
      const result = await deleteFeeStructure(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "fee_structure.deleted", entityType: "fee_structure", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: financialKeys.all }); },
  });
}

// Academic Years
import { fetchAcademicYears } from '@/lib/api/settings';

export function useAcademicYearsDirect() {
  return useQuery({
    queryKey: ['academic-years'],
    queryFn: fetchAcademicYears,
    staleTime: 5 * 60 * 1000,
  });
}

export type { FeeStructure } from '@/lib/api/financial';
