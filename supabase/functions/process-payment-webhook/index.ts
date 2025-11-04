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
  metadata?: Record<string, any>;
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

    // Fetch the invoice
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", payload.invoiceId)
      .single();

    if (invoiceError) {
      throw new Error(`Invoice not found: ${invoiceError.message}`);
    }

    if (payload.status === "success") {
      // Create payment record
      const { error: paymentError } = await supabase.from("payments").insert({
        invoice_id: payload.invoiceId,
        amount: payload.amount,
        payment_method: payload.paymentMethod,
        payment_date: new Date().toISOString(),
        transaction_id: payload.transactionId,
        reference: payload.reference,
        status: "completed",
        metadata: payload.metadata,
      });

      if (paymentError) {
        throw new Error(`Failed to create payment: ${paymentError.message}`);
      }

      // Update invoice
      const newPaidAmount = Number(invoice.paid_amount || 0) + payload.amount;
      const newBalance = Number(invoice.total_amount) - newPaidAmount;
      const newStatus = newBalance <= 0 ? "paid" : "partial";

      const { error: updateError } = await supabase
        .from("invoices")
        .update({
          paid_amount: newPaidAmount,
          balance: newBalance,
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", payload.invoiceId);

      if (updateError) {
        throw new Error(`Failed to update invoice: ${updateError.message}`);
      }

      // Create notification for successful payment
      const { data: student } = await supabase
        .from("students")
        .select("profile_id")
        .eq("id", invoice.student_id)
        .single();

      if (student) {
        await supabase.from("notifications").insert({
          user_id: student.profile_id,
          title: "Payment Received",
          message: `Payment of ${payload.currency} ${payload.amount} received for invoice #${invoice.invoice_number}`,
          type: "payment",
          priority: "normal",
        });
      }

      console.log(`Payment processed successfully: ${payload.transactionId}`);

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
  } catch (error: any) {
    console.error("Error processing payment webhook:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}, 'HMAC_WEBHOOK_SECRET_PAYMENT_PROCESS', corsHeaders),
  { maxRequests: 20, windowMs: 60000, keyPrefix: 'process-payment-webhook' }
));
