import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import { paymentRateLimiter } from "@/lib/rate-limiter";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { exactMoneyMinorUnits, toExactMoneyString } from "@/lib/exact-money";

// Re-export types from API
export type {
  SubscriptionInvoice,
  SubscriptionPayment,
  BillingHistoryItem,
} from "@/lib/api/financial";

export function useSubscriptionBilling() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  // Fetch invoices (backend scopes to the caller's tenant from the JWT)
  const {
    data: invoices,
    error: invoiceError,
    isLoading: invoicesLoading,
    refetch: refetchInvoices,
  } = useQuery({
    queryKey: ["subscription-invoices", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchSubscriptionInvoices();
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Fetch payments for the current tenant
  const {
    data: payments,
    error: paymentError,
    isLoading: paymentsLoading,
    refetch: refetchPayments,
  } = useQuery({
    queryKey: ["subscription-payments", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchSubscriptionPayments(profile?.tenant_id ?? undefined);
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch billing history
  const {
    data: billingHistory,
    error: billingHistoryError,
    refetch: refetchBillingHistory,
  } = useQuery({
    queryKey: ["billing-history", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return financialApi.fetchBillingHistory(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Generate invoice mutation. `amount` is TEXT end-to-end:
  // CreateTenantInvoiceDto.amount is @IsExactMoney and rejects a JSON number.
  const generateInvoice = useMutation({
    mutationFn: async ({
      tenantId,
      amount,
      description,
      due_date,
    }: {
      tenantId: string;
      amount: string;
      description: string;
      due_date: string;
    }) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "invoices");

      const result = await financialApi.generateSubscriptionInvoice(tenantId, {
        amount,
        description,
        due_date,
      });

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "invoice.generated",
        entityType: "subscription_invoice",
        entityId: result?.invoiceId,
        details: { tenantId, amount, description, due_date },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Invoice generated successfully");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      // The Activity tab reads the combined invoice+payment feed under this key.
      queryClient.invalidateQueries({ queryKey: ["billing-history"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate invoice: ${error.message}`);
    },
  });

  // Record payment mutation. The backend owns balance validation, invoice
  // status transitions and idempotency for POST /finance/invoices/:id/payments,
  // so the hook only forwards the validated DTO fields.
  // `amount` is the text the bursar typed: RecordSubscriptionPaymentDto.amount
  // is @IsExactMoney and rejects a JSON number (INV-MONEY-002).
  const recordPayment = useMutation({
    mutationFn: async ({
      invoiceId,
      amount,
      method,
      transactionId,
    }: {
      invoiceId: string;
      amount: string;
      method: string;
      transactionId?: string;
    }) => {
      try {
        // Rate limiting check
        const rateLimitCheck = await paymentRateLimiter.isAllowed(invoiceId);
        if (!rateLimitCheck.allowed) {
          throw new Error(
            `Too many payment attempts. Please wait until ${rateLimitCheck.resetAt.toLocaleTimeString()}`
          );
        }

        // Compare in integer minor units — never by coercing the typed text
        // back to a float. An unrepresentable amount throws here.
        const exactAmount = toExactMoneyString(amount, "Payment amount");
        if ((exactMoneyMinorUnits(exactAmount) ?? 0n) <= 0n) {
          throw new Error("Payment amount must be greater than zero");
        }

        // Record payment (backend computes balance + status server-side)
        const paymentData = await financialApi.recordSubscriptionPayment(invoiceId, {
          amount: exactAmount,
          method,
          transactionId,
        });

        // Log audit event for payment processing
        const { logPaymentProcessing } = await import("@/lib/audit/auditLogger");
        // The audit trail records the same figure that was sent; the wire
        // value stays the exact string.
        await logPaymentProcessing(
          paymentData.paymentId,
          invoiceId,
          Number(exactAmount),
          method,
          transactionId
        );

        return paymentData;
      } catch (err) {
        prodConsole.error("Payment recording failed:", err);
        throw err;
      }
    },
    onSuccess: () => {
      toast.success("Payment recorded successfully");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["subscription-payments"] });
      queryClient.invalidateQueries({ queryKey: ["billing-history"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to record payment: ${error.message}`);
    },
  });

  // Cancel invoice mutation
  const cancelInvoice = useMutation({
    mutationFn: async (invoiceId: string) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "delete", "invoices", invoiceId);

      const result = await financialApi.cancelSubscriptionInvoice(invoiceId);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "invoice.cancelled",
        entityType: "subscription_invoice",
        entityId: invoiceId,
        details: { status: "cancelled" },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Invoice cancelled");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["billing-history"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to cancel invoice: ${error.message}`);
    },
  });

  // Update invoice mutation. Input is constrained to the fields the backend
  // UpdateInvoiceDto whitelists (status/due_date/notes) so a forbidNonWhitelisted
  // 400 cannot be triggered from the call site.
  const updateInvoice = useMutation({
    mutationFn: async ({
      id,
      status,
      due_date,
      notes,
    }: {
      id: string;
      status?: string;
      due_date?: string;
      notes?: string;
    }) => {
      if (!profile?.id) throw new Error("Not authenticated");
      const payload: { status?: string; due_date?: string; notes?: string } = {};
      if (status !== undefined) payload.status = status;
      if (due_date !== undefined) payload.due_date = due_date;
      if (notes !== undefined) payload.notes = notes;
      await financialApi.updateSubscriptionInvoice(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["billing-history"] });
      toast.success("Invoice updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update invoice: ${error.message}`);
    },
  });

  const retry = () => {
    void Promise.all([refetchInvoices(), refetchPayments()]);
  };

  return {
    invoices,
    payments,
    billingHistory,
    invoiceError,
    paymentError,
    billingHistoryError,
    error: invoiceError ?? paymentError,
    retry,
    retryBillingHistory: refetchBillingHistory,
    isLoading: invoicesLoading || paymentsLoading,
    generateInvoice,
    recordPayment,
    cancelInvoice,
    updateInvoice,
  };
}

/**
 * Platform-level invoice hook for platform admins
 * Fetches all invoices across all tenants
 */
export function usePlatformInvoices() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["platform-invoices"],
    queryFn: async () => {
      // Platform admins can view all invoices
      return financialApi.fetchAllSubscriptionInvoices();
    },
    enabled: !!profile?.id,
  });
}
