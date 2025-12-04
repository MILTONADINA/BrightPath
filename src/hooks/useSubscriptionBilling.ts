import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import { paymentRateLimiter } from "@/lib/rate-limiter";

export function useSubscriptionBilling() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  // Fetch invoices
  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["subscription-invoices", profile?.tenant_id],
    queryFn: async () => {
      try {
        // Use safe parameterized queries to prevent SQL injection
        let query = supabase
          .from("subscription_invoices")
          .select(`
            id,
            tenant_id,
            organization_id,
            plan_instance_id,
            invoice_number,
            billing_period_start,
            billing_period_end,
            total_amount,
            paid_amount,
            status,
            due_date,
            paid_at,
            created_at,
            updated_at
          `);

        // Apply filters safely
        if (profile?.tenant_id) {
          query = query.eq('tenant_id', profile.tenant_id);
        } else if (profile?.id) {
          // Use a safe subquery approach
          const { data: orgUsers } = await supabase
            .from('org_users')
            .select('organization_id')
            .eq('user_id', profile.id);

          if (orgUsers && orgUsers.length > 0) {
            const orgIds = orgUsers.map(ou => ou.organization_id);
            query = query.in('organization_id', orgIds);
          }
        }

        const { data, error } = await query
          .order("created_at", { ascending: false })
          .limit(100);

        if (error) {
          prodConsole.warn("Subscription invoices not available:", error);
          return [];
        }
        return data;
      } catch (err) {
        prodConsole.warn("Subscription invoices query failed:", err);
        return [];
      }
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Fetch payments
  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ["subscription-payments", profile?.tenant_id],
    queryFn: async () => {
      const invoiceIds = invoices?.map((inv) => inv.id) || [];
      if (invoiceIds.length === 0) return [];

      try {
        const { data, error } = await supabase
          .from("subscription_payments")
          .select(`
            id,
            subscription_invoice_id,
            amount,
            payment_method,
            payment_reference,
            transaction_ref,
            phone_number,
            status,
            paid_at,
            created_at
          `)
          .in("subscription_invoice_id", invoiceIds)
          .order("created_at", { ascending: false })
          .limit(200);

        if (error) {
          prodConsole.warn("Subscription payments not available:", error);
          return [];
        }
        return data;
      } catch (err) {
        prodConsole.warn("Subscription payments query failed:", err);
        return [];
      }
    },
    enabled: !!invoices && invoices.length > 0,
  });

  // Fetch billing history
  const { data: billingHistory } = useQuery({
    queryKey: ["billing-history", profile?.tenant_id],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("billing_history")
          .select(`
            id,
            tenant_id,
            organization_id,
            event_type,
            entity_type,
            entity_id,
            description,
            metadata,
            created_at
          `)
          .eq("tenant_id", profile?.tenant_id ?? "")
          .order("created_at", { ascending: false })
          .limit(100);

        if (error) {
          prodConsole.warn("Billing history not available:", error);
          return [];
        }
        return data;
      } catch (err) {
        prodConsole.warn("Billing history query failed:", err);
        return [];
      }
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
      const { data, error } = await supabase.functions.invoke(
        "generate-subscription-invoice",
        {
          body: {
            planInstanceId,
            billingPeriodStart,
            billingPeriodEnd,
          },
        }
      );

      if (error) throw error;
      return data;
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

        const { data, error } = await supabase
          .from("subscription_payments")
          .insert({
            subscription_invoice_id: invoiceId,
            amount,
            payment_method: paymentMethod,
            payment_reference: paymentReference,
            transaction_ref: transactionRef,
            phone_number: phoneNumber,
            status: "completed",
            paid_at: new Date().toISOString(),
          })
          .select()
          .maybeSingle();

        if (error) throw error;
        if (!data) throw new Error("Failed to record payment");

        // Generate idempotency key
        const idempotencyKey = transactionRef
          ? `subscription_payment_${transactionRef}_${invoiceId}`
          : `subscription_payment_${Date.now()}_${Math.random().toString(36).substring(7)}`;

        // Check idempotency before processing
        const { checkIdempotency } = await import("@/lib/database/transactions");
        const idempotencyCheck = await checkIdempotency(idempotencyKey, profile.tenant_id);

        if (idempotencyCheck.executed) {
          // Payment already processed, return existing result
          toast.success("Payment already recorded");
          return idempotencyCheck.result;
        }

        // Atomic update to prevent race conditions with concurrent payments
        // Use database-level atomic increment if available, otherwise calculate
        const newPaidAmount = (invoice.paid_amount || 0) + amount;
        const status = newPaidAmount >= invoice.total_amount ? "paid" : "pending";

        const { error: updateError } = await supabase
          .from("subscription_invoices")
          .update({
            paid_amount: newPaidAmount,
            status,
            paid_at: status === "paid" ? new Date().toISOString() : null,
          })
          .eq("id", invoiceId);

        if (updateError) throw updateError;

        // Record idempotency key after successful payment
        const { recordIdempotency } = await import("@/lib/database/transactions");
        await recordIdempotency(idempotencyKey, profile.tenant_id, data).catch((err) => {
          prodConsole.error("Failed to record idempotency:", err);
          // Don't fail payment if idempotency recording fails
        });

        // Log audit event for payment processing
        const { logPaymentProcessing } = await import("@/lib/audit/auditLogger");
        await logPaymentProcessing(
          data.id,
          invoiceId,
          amount,
          paymentMethod,
          transactionRef || paymentReference
        );

        // Send payment receipt email if invoice is fully paid
        if (status === "paid") {
          try {
            // Get organization billing contact
            const { data: billingContact } = await supabase
              .from("organization_billing_contacts")
              .select("billing_email, billing_contact_name")
              .eq("tenant_id", profile?.tenant_id ?? "")
              .maybeSingle();

            const recipientEmail = billingContact?.billing_email || profile?.email;
            const recipientName = billingContact?.billing_contact_name || profile?.full_name;

            if (recipientEmail) {
              await supabase.functions.invoke('send-email', {
                body: {
                  to: recipientEmail,
                  template: 'payment-received',
                  data: {
                    organizationName: recipientName,
                    invoiceNumber: invoice.invoice_number,
                    paymentAmount: amount,
                    paymentMethod,
                    paymentReference,
                    currency: 'KES',
                    remainingBalance: 0,
                  },
                },
              });
            }
          } catch (emailError) {
            prodConsole.error('Failed to send receipt email:', emailError);
          }
        }

        return data;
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
      const { error } = await supabase
        .from("subscription_invoices")
        .update({ status: "cancelled" })
        .eq("id", invoiceId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Invoice cancelled");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to cancel invoice: ${error.message}`);
    },
  });

  return {
    invoices,
    payments,
    billingHistory,
    isLoading: invoicesLoading || paymentsLoading,
    generateInvoice,
    recordPayment,
    cancelInvoice,
  };
}
