import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Webhooks are server-to-server — no CORS headers are needed or sent.
const JSON_HEADERS = { "Content-Type": "application/json" };

interface AirtelCallback {
    transaction?: {
        id: string;
        status: string;
        message?: string;
        airtel_money_id?: string;
    };
}

serve(async (req) => {
  // Webhooks accept POST only — no OPTIONS preflight needed.
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: JSON_HEADERS,
    });
  }

  try {
    // --- Webhook secret validation ---
    // Airtel sends a pre-shared token in the Authorization header or X-Callback-Token.
    // Reject requests without a valid token to prevent spoofed callbacks.
    const webhookSecret = Deno.env.get("AIRTEL_WEBHOOK_SECRET");
    if (webhookSecret) {
      const authHeader = req.headers.get("authorization") || req.headers.get("x-callback-token") || "";
      const token = authHeader.replace(/^Bearer\s+/i, "");
      if (token !== webhookSecret) {
        console.warn("[Airtel Webhook] REJECTED — invalid webhook secret");
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 401,
          headers: JSON_HEADERS,
        });
      }
    } else {
      console.error("[Airtel Webhook] AIRTEL_WEBHOOK_SECRET not configured — rejecting all requests");
      return new Response(JSON.stringify({ error: "Webhook secret not configured" }), {
        status: 503,
        headers: JSON_HEADERS,
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const data: AirtelCallback = await req.json();
    const transactionId = data.transaction?.id;
    const status = data.transaction?.status;

    if (!transactionId) {
        console.warn('[Airtel Webhook] Missing transaction ID');
        return new Response(JSON.stringify({ message: "Missing transaction ID" }), {
            status: 400,
            headers: JSON_HEADERS,
        });
    }

    // Find pending payment
    const { data: pendingPayment } = await supabase
        .from('payments')
        .select('id, payment_reference, status, metadata, invoice_id, amount, student_id')
        .eq('payment_reference', transactionId)
        .eq('status', 'pending')
        .single();

    if (!pendingPayment) {
        console.warn('[Airtel Webhook] No pending payment found for:', transactionId);
        // Return 200 to acknowledge anyway
        return new Response(JSON.stringify({ message: "Payment not found" }), {
            status: 200,
            headers: JSON_HEADERS,
        });
    }

    if (status === 'SUCCESS' || status === 'TS') {
         // Update payment as completed
         await supabase
             .from('payments')
             .update({
                 status: 'completed',
                 metadata: {
                     ...(pendingPayment.metadata as Record<string, unknown> || {}),
                     airtelMoneyId: data.transaction?.airtel_money_id,
                     transactionDate: new Date().toISOString(),
                 },
             })
             .eq('id', pendingPayment.id);

         // Allocate to invoice if applicable
         if (pendingPayment.invoice_id) {
             // Try to insert allocation (if table exists)
             await supabase
                 .from('payment_allocations')
                 .insert({
                     payment_id: pendingPayment.id,
                     invoice_id: pendingPayment.invoice_id,
                     amount: pendingPayment.amount,
                 }).select().maybeSingle(); // Use maybeSingle to avoid errors if RLS issues

             // Update invoice amount_paid
             const { data: invoice } = await supabase
                 .from('invoices')
                 .select('amount_paid, total_amount')
                 .eq('id', pendingPayment.invoice_id)
                 .single();

             if (invoice) {
                 const currentAmount = invoice.amount_paid || 0;
                 const newAmountPaid = currentAmount + pendingPayment.amount;
                 const newStatus = newAmountPaid >= invoice.total_amount ? 'paid' : 'partially_paid';

                 await supabase
                     .from('invoices')
                     .update({
                         amount_paid: newAmountPaid,
                         status: newStatus,
                     })
                     .eq('id', pendingPayment.invoice_id);
             }
         }

         // Create notification
         if (pendingPayment.student_id) {
             await supabase.from('notifications').insert({
                 recipient_id: pendingPayment.student_id,
                 title: 'Payment Received',
                 message: `Airtel Money payment of ${pendingPayment.amount} received successfully.`,
                 type: 'payment',
             });
         }
    } else {
         // Mark payment as failed
         await supabase
             .from('payments')
             .update({
                 status: 'failed',
                 metadata: {
                     ...(pendingPayment.metadata as Record<string, unknown> || {}),
                     error: data.transaction?.message || 'Payment failed',
                 },
             })
             .eq('id', pendingPayment.id);
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: JSON_HEADERS,
    });

  } catch (error) {
    console.error("Airtel Webhook Error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: JSON_HEADERS,
    });
  }
});
