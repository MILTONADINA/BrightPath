import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, stripe-signature',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const signature = req.headers.get('stripe-signature');
    const body = await req.text();

    // Initialize Supabase client with service role for webhook processing
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Parse the event
    const event = JSON.parse(body);

    console.log('Stripe webhook received:', event.type);

    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object;
      const invoiceId = paymentIntent.metadata?.invoice_id;
      const tenantId = paymentIntent.metadata?.tenant_id;

      if (!invoiceId || !tenantId) {
        console.error('Missing metadata in payment intent');
        return new Response(JSON.stringify({ received: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Update payment record
      const { error: paymentError } = await supabase
        .from('payments')
        .update({
          status: 'completed',
          payment_data: paymentIntent,
        })
        .eq('reference_number', paymentIntent.id)
        .eq('tenant_id', tenantId);

      if (paymentError) {
        console.error('Error updating payment:', paymentError);
      }

      // Get invoice details
      const { data: invoice } = await supabase
        .from('invoices')
        .select('*, students!inner(profile_id)')
        .eq('id', invoiceId)
        .single();

      if (invoice) {
        const amount = paymentIntent.amount / 100; // Convert from cents
        const newPaidAmount = (invoice.paid_amount || 0) + amount;
        const newBalance = invoice.total_amount - newPaidAmount;
        const newStatus = newBalance <= 0 ? 'paid' : newPaidAmount > 0 ? 'partial' : 'pending';

        // Update invoice
        await supabase
          .from('invoices')
          .update({
            paid_amount: newPaidAmount,
            balance: newBalance,
            status: newStatus,
          })
          .eq('id', invoiceId);

        // Generate receipt
        const receiptNumber = `RCP-${new Date().getFullYear()}${(new Date().getMonth() + 1).toString().padStart(2, '0')}${Date.now()}`;
        
        await supabase.from('receipts').insert({
          tenant_id: tenantId,
          invoice_id: invoiceId,
          receipt_number: receiptNumber,
          amount_paid: amount,
          payment_method: 'card',
          reference_number: paymentIntent.id,
        });

        // Create notification
        await supabase.from('notifications').insert({
          tenant_id: tenantId,
          user_id: invoice.students.profile_id,
          type: 'payment_success',
          title: 'Payment Received',
          message: `Your payment of ${amount} has been received. Receipt: ${receiptNumber}`,
        });
      }
    }

    return new Response(
      JSON.stringify({ received: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Webhook error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
