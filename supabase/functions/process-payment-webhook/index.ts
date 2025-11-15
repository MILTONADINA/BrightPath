import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withHmacAuth } from "../_shared/hmac-auth.ts";
import { withRateLimit } from "../_shared/rate-limiter-edge.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp",
};

interface PaymentWebhook {
  transactionId: string;
  invoiceId: string;
  amount: number;
  currency: string;
  status: "success" | "failed" | "pending";
  paymentMethod: "mpesa" | "bank" | "card" | "cash";
  reference?: string;
  metadata?: Record<string, unknown>;
}

serve(withRateLimit(
  withHmacAuth(async (req) => {

  try {
    const payload: PaymentWebhook = await req.json();

    console.log("Processing payment webhook:", payload);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch the invoice (explicit columns to avoid over-fetching)
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("id, invoice_number, total_amount, paid_amount, student_id, status")
      .eq("id", payload.invoiceId)
      .single();

    if (invoiceError) {
      const errorMessage = invoiceError instanceof Error ? invoiceError.message : "Unknown error";
      throw new Error(`Invoice not found: ${errorMessage}`);
    }

    if (payload.status === "success") {
      // Create payment record first
      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .insert({
          invoice_id: payload.invoiceId,
          amount: payload.amount,
          payment_method: payload.paymentMethod,
          payment_date: new Date().toISOString(),
          transaction_id: payload.transactionId,
          reference: payload.reference,
          status: "completed",
          metadata: payload.metadata,
        })
        .select()
        .single();

      if (paymentError) {
        const errorMessage = paymentError instanceof Error ? paymentError.message : "Unknown error";
        throw new Error(`Failed to create payment: ${errorMessage}`);
      }

      if (!payment) {
        throw new Error("Payment record not created");
      }

      // Use atomic RPC function to update invoice (prevents race conditions)
      const { data: updateResult, error: rpcError } = await supabase.rpc(
        "record_payment_atomic",
        {
          p_invoice_id: payload.invoiceId,
          p_amount: payload.amount,
          p_payment_id: payment.id,
        }
      );

      if (rpcError || !updateResult?.success) {
        // Rollback payment if invoice update fails
        await supabase.from("payments").delete().eq("id", payment.id);
        throw new Error(
          rpcError?.message || updateResult?.error || "Failed to update invoice atomically"
        );
      }

      const newPaidAmount = updateResult.paid_amount;
      const newStatus = updateResult.status;

      // Create notification for successful payment
      const { data: student } = await supabase
        .from("students")
        .select("profile_id")
        .eq("id", invoice.student_id)
        .maybeSingle();

      if (student?.profile_id) {
        await supabase.from("notifications").insert({
          user_id: student.profile_id,
          title: "Payment Received",
          message: `Payment of ${payload.currency || ""} ${payload.amount} received for invoice #${invoice.invoice_number || invoice.id}`,
          type: "payment",
          priority: "normal",
        });
      }

      console.log(`Payment processed successfully: ${payload.transactionId}`);

      const newBalance = Number(invoice.total_amount) - newPaidAmount;

      return new Response(
        JSON.stringify({
          success: true,
          message: "Payment processed successfully",
          invoiceStatus: newStatus,
          balance: newBalance,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } else if (payload.status === "failed") {
      // Log failed payment attempt
      await supabase.from("payment_failures").insert({
        invoice_id: payload.invoiceId,
        transaction_id: payload.transactionId,
        amount: payload.amount,
        reason: payload.metadata?.reason || "Payment failed",
        failed_at: new Date().toISOString(),
      });

      console.log(`Payment failed: ${payload.transactionId}`);

      return new Response(
        JSON.stringify({
          success: false,
          message: "Payment failed",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Webhook processed",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error processing payment webhook:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}, 'HMAC_WEBHOOK_SECRET_PAYMENT_PROCESS', corsHeaders),
  { maxRequests: 20, windowMs: 60000, keyPrefix: 'process-payment-webhook' }
));
