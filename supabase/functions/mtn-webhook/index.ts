import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface MTNCallback {
    referenceId?: string;
    externalId?: string;
    status: string;
    reason?: string;
    financialTransactionId?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const data: MTNCallback = await req.json();
    const referenceId = data.referenceId || data.externalId;
    const status = data.status;

    if (!referenceId) {
        return new Response(JSON.stringify({ message: "Missing reference ID" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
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
            headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    if (status === 'SUCCESSFUL') {
         // Update payment as completed
         await supabase
             .from('payments')
             .update({
                 status: 'completed',
                 metadata: {
                     ...(pendingPayment.metadata as Record<string, unknown> || {}),
                     financialTransactionId: data.financialTransactionId,
                     transactionDate: new Date().toISOString(),
                 },
             })
             .eq('id', pendingPayment.id);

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
         // Mark payment as failed
         await supabase
             .from('payments')
             .update({
                 status: 'failed',
                 metadata: {
                     ...(pendingPayment.metadata as Record<string, unknown> || {}),
                     error: data.reason || 'Payment failed',
                 },
             })
             .eq('id', pendingPayment.id);
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("MTN Webhook Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
