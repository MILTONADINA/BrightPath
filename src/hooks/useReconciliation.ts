/**
 * Reconciliation Hooks
 * 
 * Hooks for the Reconciliation page
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchUnmatchedPayments,
  fetchUnpaidInvoicesForReconciliation,
  fetchStudentInvoicesForMatch,
  matchPaymentToInvoice,
  autoMatchPayments,
  type UnmatchedPayment,
  type UnpaidInvoice,
  type StudentInvoiceForMatch,
} from "@/lib/api/finance";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { UnmatchedPayment, UnpaidInvoice, StudentInvoiceForMatch };

/**
 * Hook to fetch unmatched payments
 */
export function useUnmatchedPayments() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["unmatched-payments", profile?.tenant_id],
    queryFn: () => fetchUnmatchedPayments(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * Hook to fetch unpaid invoices
 */
export function useUnpaidInvoices() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["unpaid-invoices", profile?.tenant_id],
    queryFn: () => fetchUnpaidInvoicesForReconciliation(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Hook to fetch student invoices for matching
 */
export function useStudentInvoicesForMatch(studentId: string | undefined) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student-invoices-for-match", studentId, profile?.tenant_id],
    queryFn: () => fetchStudentInvoicesForMatch(profile!.tenant_id!, studentId!),
    enabled: !!profile?.tenant_id && !!studentId,
  });
}

/**
 * Hook to match payment to invoice
 */
export function useMatchPayment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      paymentId,
      invoiceId,
      paymentAmount,
      invoiceTotalAmount,
      invoiceAmountPaid,
    }: {
      paymentId: string;
      invoiceId: string;
      paymentAmount: number;
      invoiceTotalAmount: number;
      invoiceAmountPaid: number;
    }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "create", "payment_match"); // Treat match as creation of a link/reconciliation

      const result = await matchPaymentToInvoice(
        profile.tenant_id,
        paymentId,
        invoiceId,
        paymentAmount,
        invoiceTotalAmount,
        invoiceAmountPaid
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "finance.payment_matched",
        entityType: "payment_match",
        entityId: paymentId, // Using paymentId as primary ref
        details: { invoiceId, paymentAmount }
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unmatched-payments"] });
      queryClient.invalidateQueries({ queryKey: ["unpaid-invoices"] });
      toast.success("Payment matched to invoice successfully");
    },
    onError: (err: Error) => {
      toast.error(`Match failed: ${err.message}`);
    },
  });
}

/**
 * Hook to auto-match payments
 */
export function useAutoMatchPayments() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      unmatchedPayments,
      unpaidInvoices,
    }: {
      unmatchedPayments: UnmatchedPayment[];
      unpaidInvoices: UnpaidInvoice[];
    }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "create", "payment_match"); // Bulk match

      const result = await autoMatchPayments(profile.tenant_id, unmatchedPayments, unpaidInvoices);

       await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "finance.auto_matched",
        entityType: "payment_match_batch",
        entityId: "batch",
        details: { count: result }
      });
      return result;
    },
    onSuccess: (matchedCount) => {
      queryClient.invalidateQueries({ queryKey: ["unmatched-payments"] });
      queryClient.invalidateQueries({ queryKey: ["unpaid-invoices"] });
      toast.success(`Auto-matched ${matchedCount} payment(s)`);
    },
    onError: (err: Error) => {
      toast.error(`Auto-match failed: ${err.message}`);
    },
  });
}
