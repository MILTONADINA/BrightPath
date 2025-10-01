import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createHmac } from "https://deno.land/std@0.168.0/node/crypto.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-signature",
};

function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  const hmac = createHmac("sha256", secret);
  hmac.update(payload);
  const computedSignature = hmac.digest("hex");
  return computedSignature === signature;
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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify webhook signature
    const signature = req.headers.get("x-webhook-signature");
    const webhookSecret = Deno.env.get("MPESA_WEBHOOK_SECRET") ?? "";
    const rawBody = await req.text();
    
    if (webhookSecret && signature && !verifyWebhookSignature(rawBody, signature, webhookSecret)) {
      console.error("Invalid webhook signature");
      return new Response(
        JSON.stringify({ error: "Invalid signature" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const callback: MPesaCallback = JSON.parse(rawBody);
    const { stkCallback } = callback.Body;

    console.log("M-Pesa callback received:", stkCallback);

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
      console.error("Payment not found:", fetchError);
      return new Response(
        JSON.stringify({ error: "Payment not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update payment status with webhook signature and processing timestamp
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
          receipt_number: `RCP-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          payment_id: payment.id,
        });
      }
    }

    console.log(`Payment ${payment.id} updated: ${isSuccess ? "completed" : "failed"}`);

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
});
