import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withHmacAuth } from "../_shared/hmac-auth.ts";
import { withRateLimit, getClientIP } from "../_shared/rate-limiter-edge.ts";

// Strict CORS configuration - no wildcards
function getCorsHeaders(origin: string | null): Record<string, string> {
  const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") || "").split(",").map(s => s.trim()).filter(Boolean);
  const sandboxMode = Deno.env.get("SANDBOX_MODE") === "true";

  // Add sandbox origins in development
  if (sandboxMode) {
    allowedOrigins.push(
      "http://localhost:8080",
      "http://localhost:5173",
      "https://*.lovable.app",
      "https://*.lovable.dev"
    );
  }

  const isAllowed = origin && allowedOrigins.some(allowed => {
    if (allowed.includes('*')) {
      const regex = new RegExp('^' + allowed.replace(/\*/g, '.*').replace(/\./g, '\\.') + '$');
      return regex.test(origin);
    }
    return origin === allowed;
  });

  return {
    "Access-Control-Allow-Origin": isAllowed ? origin : "",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp",
    "Vary": "Origin",
  };
}

interface MPesaCallback {
  Body: {
    stkCallback: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: {
        Item: Array<{
          Name: string;
          Value: string | number;
        }>;
      };
    };
  };
}

serve(withRateLimit(
  withHmacAuth(async (req) => {
    const origin = req.headers.get("Origin");
    const corsHeaders = getCorsHeaders(origin);

    try {
      const rawBody = await req.text();
      const supabase = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
      );

      const callback: MPesaCallback = JSON.parse(rawBody);
      const { stkCallback } = callback.Body;

    // M-Pesa callback received (logged via Supabase edge function logs)

    // Extract payment details
    const resultCode = stkCallback.ResultCode;
    const isSuccess = resultCode === 0;

    let amount = 0;
    let phoneNumber = "";
    let mpesaReceiptNumber = "";
    let transactionDate = "";

    if (isSuccess && stkCallback.CallbackMetadata) {
      stkCallback.CallbackMetadata.Item.forEach((item) => {
        if (item.Name === "Amount") amount = Number(item.Value);
        if (item.Name === "MpesaReceiptNumber") mpesaReceiptNumber = String(item.Value);
        if (item.Name === "PhoneNumber") phoneNumber = String(item.Value);
        if (item.Name === "TransactionDate") transactionDate = String(item.Value);
      });
    }

    // Find pending payment by CheckoutRequestID
    const { data: payment, error: fetchError } = await supabase
      .from("payments")
      .select("*")
      .eq("metadata->>CheckoutRequestID", stkCallback.CheckoutRequestID)
      .eq("status", "pending")
      .single();

    if (fetchError || !payment) {
      return new Response(
        JSON.stringify({ error: "Payment not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update payment status with processing timestamp
    const signature = req.headers.get("x-webhook-signature");
    const { error: updateError } = await supabase
      .from("payments")
      .update({
        status: isSuccess ? "completed" : "failed",
        transaction_ref: mpesaReceiptNumber,
        paid_at: isSuccess ? new Date().toISOString() : null,
        processed_at: new Date().toISOString(),
        webhook_signature: signature || null,
        metadata: {
          ...payment.metadata,
          ResultDesc: stkCallback.ResultDesc,
          TransactionDate: transactionDate,
        },
      })
      .eq("id", payment.id);

    if (updateError) {
      console.error("Error updating payment:", updateError);
      throw updateError;
    }

    // Update invoice if payment successful
    if (isSuccess) {
      const { data: invoice } = await supabase
        .from("invoices")
        .select("*")
        .eq("id", payment.invoice_id)
        .single();

      if (invoice) {
        const newPaidAmount = (invoice.paid_amount || 0) + amount;
        const newStatus = newPaidAmount >= invoice.total_amount ? "paid" : "pending";

        await supabase
          .from("invoices")
          .update({
            paid_amount: newPaidAmount,
            status: newStatus,
          })
          .eq("id", invoice.id);

        // Generate receipt
        await supabase.from("receipts").insert({
          receipt_number: `RCP-${crypto.randomUUID()}`,
          payment_id: payment.id,
        });
      }
    }

    // Payment status updated (logged via Supabase edge function logs)

    return new Response(
      JSON.stringify({ success: true, status: isSuccess ? "completed" : "failed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error processing M-Pesa callback:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}, 'MPESA_WEBHOOK_SECRET'),
  { maxRequests: 10, windowMs: 60000, keyPrefix: 'mpesa-callback' } // 10 req/min per IP
));
