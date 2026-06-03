import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Webhooks are server-to-server — no CORS headers are needed or sent.
const JSON_HEADERS = { "Content-Type": "application/json" };

interface MTNCallback {
    referenceId?: string;
    externalId?: string;
    status: string;
    reason?: string;
    financialTransactionId?: string;
    amount?: number | string;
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
    // MTN sends a pre-shared token in the Authorization or X-Callback-Token header.
    // Reject requests without a valid token to prevent spoofed callbacks.
    const webhookSecret = Deno.env.get("MTN_WEBHOOK_SECRET");
    if (webhookSecret) {
      const authHeader = req.headers.get("authorization") || req.headers.get("x-callback-token") || "";
      const token = authHeader.replace(/^Bearer\s+/i, "");
      if (token !== webhookSecret) {
        console.warn("[MTN Webhook] REJECTED — invalid webhook secret");
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 401,
          headers: JSON_HEADERS,
        });
      }
    } else {
      console.error("[MTN Webhook] MTN_WEBHOOK_SECRET not configured — rejecting all requests");
      return new Response(JSON.stringify({ error: "Webhook secret not configured" }), {
        status: 503,
        headers: JSON_HEADERS,
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const data: MTNCallback = await req.json();
    const referenceId = data.referenceId || data.externalId;
    const status = data.status;

    if (!referenceId) {
        return new Response(JSON.stringify({ message: "Missing reference ID" }), {
            status: 400,
            headers: JSON_HEADERS,
        });
    }

    // --- Idempotency check ---
    // If this transaction was already processed (completed or failed), return 200 immediately.
    const { data: existingPayment } = await supabase
        .from('payments')
        .select('id, status')
        .eq('payment_reference', referenceId)
        .in('status', ['completed', 'failed'])
        .maybeSingle();

    if (existingPayment) {
        console.info('[MTN Webhook] Already processed:', referenceId, existingPayment.status);
        return new Response(JSON.stringify({ message: "Already processed" }), {
            status: 200,
            headers: JSON_HEADERS,
        });
    }

    // Find pending payment
    const { data: pendingPayment } = await supabase
        .from('payments')
        .select('id, payment_reference, status, metadata, invoice_id, amount, student_id')
        .eq('payment_reference', referenceId)
        .eq('status', 'pending')
        .single();

    if (!pendingPayment) {
        // Return 200
        return new Response(JSON.stringify({ message: "Payment not found" }), {
            status: 200,
            headers: JSON_HEADERS,
        });
    }

    if (status === 'SUCCESSFUL') {
         // --- Amount validation ---
         // Verify the callback amount matches the pending payment amount (within 0.01 tolerance).
         const callbackAmount = data.amount;
         if (callbackAmount !== undefined && callbackAmount !== null) {
             if (Math.abs(Number(callbackAmount) - pendingPayment.amount) > 0.01) {
                 console.error(
                     '[MTN Webhook] Amount mismatch! Expected:',
                     pendingPayment.amount,
                     'Received:',
                     callbackAmount,
                     'RefId:',
                     referenceId
                 );
                 // Mark as failed due to amount mismatch — do not credit the invoice
                 await supabase
                     .from('payments')
                     .update({
                         status: 'failed',
                         metadata: {
                             ...(pendingPayment.metadata as Record<string, unknown> || {}),
                             error: 'Amount mismatch',
                             expected_amount: pendingPayment.amount,
                             callback_amount: callbackAmount,
                         },
                     })
                     .eq('id', pendingPayment.id);

                 return new Response(JSON.stringify({ error: "Amount mismatch" }), {
                     status: 200,
                     headers: JSON_HEADERS,
                 });
             }
         }

         // --- Atomic updates: payment status + invoice via service_role client ---
         // Update payment as completed (optimistic lock: only update if still pending)
         const { data: updatedPayment, error: updateError } = await supabase
             .from('payments')
             .update({
                 status: 'completed',
                 metadata: {
                     ...(pendingPayment.metadata as Record<string, unknown> || {}),
                     financialTransactionId: data.financialTransactionId,
                     transactionDate: new Date().toISOString(),
                 },
             })
             .eq('id', pendingPayment.id)
             .eq('status', 'pending')
             .select('id')
             .maybeSingle();

         // If update returned nothing, another webhook already processed this payment
         if (!updatedPayment || updateError) {
             console.info('[MTN Webhook] Concurrent processing detected for:', referenceId);
             return new Response(JSON.stringify({ message: "Already processed" }), {
                 status: 200,
                 headers: JSON_HEADERS,
             });
         }

         // Allocate to invoice if applicable
         if (pendingPayment.invoice_id) {
             await supabase
                 .from('payment_allocations')
                 .insert({
                     payment_id: pendingPayment.id,
                     invoice_id: pendingPayment.invoice_id,
                     amount: pendingPayment.amount,
                 }).select().maybeSingle();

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
                message: `MTN Mobile Money payment of ${pendingPayment.amount} received successfully.`,
                type: 'payment',
            });
         }
    } else {
         // Mark payment as failed (only if still pending — optimistic lock)
         await supabase
             .from('payments')
             .update({
                 status: 'failed',
                 metadata: {
                     ...(pendingPayment.metadata as Record<string, unknown> || {}),
                     error: data.reason || 'Payment failed',
                 },
             })
             .eq('id', pendingPayment.id)
             .eq('status', 'pending');
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: JSON_HEADERS,
    });

  } catch (error) {
    console.error("MTN Webhook Error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: JSON_HEADERS,
    });
  }
});
