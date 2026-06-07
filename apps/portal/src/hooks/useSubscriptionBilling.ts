import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import type { SubscriptionInvoice } from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import { paymentRateLimiter } from "@/lib/rate-limiter";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type {
  SubscriptionInvoice,
  SubscriptionPayment,
  BillingHistoryEntry,
} from "@/lib/api/financial";

export function useSubscriptionBilling() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  // Fetch invoices
  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["subscription-invoices", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchSubscriptionInvoices(profile?.tenant_id, profile?.id);
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Fetch payments
  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ["subscription-payments", profile?.tenant_id],
    queryFn: async () => {
      const invoiceIds = invoices?.map((inv) => inv.id) || [];
      return financialApi.fetchSubscriptionPayments(invoiceIds);
    },
    enabled: !!invoices && invoices.length > 0,
  });

  // Fetch billing history
  const { data: billingHistory } = useQuery({
    queryKey: ["billing-history", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return financialApi.fetchBillingHistory(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Generate invoice mutation
  const generateInvoice = useMutation({
    mutationFn: async ({
      planInstanceId,
      billingPeriodStart,
      billingPeriodEnd,
    }: {
      planInstanceId: string;
      billingPeriodStart: string;
      billingPeriodEnd: string;
    }) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "invoices");

      const result = await financialApi.generateSubscriptionInvoice(
        planInstanceId,
        billingPeriodStart,
        billingPeriodEnd
      );

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "invoice.generated",
        entityType: "subscription_invoice",
        entityId: result?.id,
        details: { planInstanceId, billingPeriodStart, billingPeriodEnd },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Invoice generated successfully");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate invoice: ${error.message}`);
    },
  });

  // Record payment mutation
  const recordPayment = useMutation({
    mutationFn: async ({
      invoiceId,
      amount,
      paymentMethod,
      paymentReference,
      transactionRef,
      phoneNumber,
    }: {
      invoiceId: string;
      amount: number;
      paymentMethod: string;
      paymentReference: string;
      transactionRef?: string;
      phoneNumber?: string;
    }) => {
      try {
        // Rate limiting check
        const rateLimitCheck = await paymentRateLimiter.isAllowed(invoiceId);
        if (!rateLimitCheck.allowed) {
          throw new Error(
            `Too many payment attempts. Please wait until ${rateLimitCheck.resetAt.toLocaleTimeString()}`
          );
        }

        // Validate payment amount BEFORE inserting payment record
        const invoice = invoices?.find((inv) => inv.id === invoiceId);
        if (!invoice) throw new Error('Invoice not found');

        const remainingBalance = invoice.total_amount - (invoice.paid_amount || 0);
        if (amount <= 0 || amount > remainingBalance) {
          throw new Error(`Invalid payment amount. Remaining balance: ${remainingBalance}`);
        }

        // Record payment
        const paymentData = await financialApi.recordSubscriptionPayment(
          invoiceId,
          amount,
          paymentMethod,
          paymentReference,
          transactionRef,
          phoneNumber
        );

        // Generate idempotency key
        const idempotencyKey = transactionRef
          ? `subscription_payment_${transactionRef}_${invoiceId}`
          : `subscription_payment_${Date.now()}_${Math.random().toString(36).substring(7)}`;

        // Check idempotency before processing
        const { checkIdempotency } = await import("@/lib/database/transactions");
        const idempotencyCheck = await checkIdempotency(idempotencyKey, profile?.tenant_id || '');

        if (idempotencyCheck.executed) {
          toast.success("Payment already recorded");
          return idempotencyCheck.result;
        }

        // Update invoice status
        const newPaidAmount = (invoice.paid_amount || 0) + amount;
        const status = newPaidAmount >= invoice.total_amount ? "paid" : "pending";

        await financialApi.updateSubscriptionInvoice(invoiceId, {
          paid_amount: newPaidAmount,
          status,
          paid_at: status === "paid" ? new Date().toISOString() : null,
        });

        // Record idempotency key after successful payment
        const { recordIdempotency } = await import("@/lib/database/transactions");
        await recordIdempotency(idempotencyKey, profile?.tenant_id || '', paymentData).catch((err) => {
          prodConsole.error("Failed to record idempotency:", err);
        });

        // Log audit event for payment processing
        const { logPaymentProcessing } = await import("@/lib/audit/auditLogger");
        await logPaymentProcessing(
          paymentData.id,
          invoiceId,
          amount,
          paymentMethod,
          transactionRef || paymentReference
        );

        // Send payment receipt email if invoice is fully paid
        if (status === "paid") {
          try {
            const orgId = profile?.organization_id ?? profile?.school_id ?? undefined;
            const billingContact = orgId
              ? await financialApi.fetchOrganizationBillingContact(orgId)
              : null;
            const recipientEmail = billingContact?.email || profile?.email;
            const _recipientName = billingContact?.name || profile?.full_name;

            if (recipientEmail) {
              // Note: Email sending would be done through a dedicated email API function
              // For now, we leave this as a placeholder since the sendEmail edge function is complex
              prodConsole.log(`Would send receipt to ${recipientEmail} for invoice ${invoice.invoice_number}`);
            }
          } catch (emailError) {
            prodConsole.error('Failed to send receipt email:', emailError);
          }
        }

        return paymentData;
      } catch (err) {
        prodConsole.error('Payment recording failed:', err);
        throw err;
      }
    },
    onSuccess: () => {
      toast.success("Payment recorded successfully");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["subscription-payments"] });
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
    },
    onError: (error: Error) => {
      toast.error(`Failed to cancel invoice: ${error.message}`);
    },
  });

  // Update invoice mutation
  const updateInvoice = useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<SubscriptionInvoice>) => {
      if (!profile?.id) throw new Error("Not authenticated");
      await financialApi.updateSubscriptionInvoice(id, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      toast.success("Invoice updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update invoice: ${error.message}`);
    }
  });



  return {
    invoices,
    payments,
    billingHistory,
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
      return financialApi.fetchSubscriptionInvoices(undefined, undefined);
    },
    enabled: !!profile?.id,
  });
}
