import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.58.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const webhookSecret = Deno.env.get('WEBHOOK_SECRET')
    const supabase = createClient(supabaseUrl, supabaseKey)

    const payload = await req.json()

    // Validate webhook signature
    const signature = req.headers.get('x-webhook-signature')
    if (webhookSecret && signature) {
      const { verifyWebhookSignature } = await import('../_shared/webhook-validator.ts')
      const payloadString = JSON.stringify(payload)
      const isValid = await verifyWebhookSignature(payloadString, signature, webhookSecret)
      
      if (!isValid) {
        return new Response(
          JSON.stringify({ error: 'Invalid webhook signature' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
        )
      }
    }

    const {
      invoiceId,
      amount,
      paymentMethod,
      transactionRef,
      phoneNumber,
      status,
      metadata,
    } = payload

    // Fetch invoice
    const { data: invoice, error: invoiceError } = await supabase
      .from('subscription_invoices')
      .select('*, organizations!organization_id(*)')
      .eq('id', invoiceId)
      .single()

    if (invoiceError || !invoice) {
      throw new Error('Invoice not found')
    }

    // Create payment record
    const { data: payment, error: paymentError } = await supabase
      .from('subscription_payments')
      .insert({
        subscription_invoice_id: invoiceId,
        amount,
        payment_method: paymentMethod,
        payment_reference: transactionRef,
        transaction_ref: transactionRef,
        phone_number: phoneNumber,
        status: status === 'success' ? 'completed' : 'failed',
        paid_at: status === 'success' ? new Date().toISOString() : null,
        metadata,
      } as any)
      .select()
      .single()

    if (paymentError) {
      throw paymentError
    }

    // Update invoice if payment successful
    if (status === 'success') {
      const newPaidAmount = (invoice.paid_amount || 0) + amount
      const newStatus = newPaidAmount >= invoice.total_amount ? 'paid' : 'pending'

      await supabase
        .from('subscription_invoices')
        .update({
          paid_amount: newPaidAmount,
          status: newStatus,
          paid_at: newStatus === 'paid' ? new Date().toISOString() : null,
        } as any)
        .eq('id', invoiceId)

      // Log payment received
      await supabase.from('billing_history').insert({
        tenant_id: invoice.tenant_id,
        organization_id: invoice.organization_id,
        event_type: 'payment_received',
        entity_type: 'subscription_payment',
        entity_id: payment.id,
        description: `Payment of KES ${amount.toLocaleString()} received for invoice ${invoice.invoice_number}`,
        metadata: {
          payment_id: payment.id,
          invoice_id: invoiceId,
          amount,
          method: paymentMethod,
        },
      } as any)

      // Send payment receipt email
      if (invoice.organizations?.billing_contact_email) {
        try {
          await supabase.functions.invoke('send-email', {
            body: {
              to: invoice.organizations.billing_contact_email,
              template: 'payment-received',
              data: {
                organizationName: invoice.organizations.name,
                invoiceNumber: invoice.invoice_number,
                paymentAmount: amount,
                paymentMethod,
                paymentReference: transactionRef,
                currency: invoice.organizations.currency || 'KES',
                remainingBalance: invoice.total_amount - newPaidAmount,
              },
            },
          })
        } catch (emailError) {
          console.error('Failed to send receipt email:', emailError)
        }
      }
    } else {
      // Log failed payment
      await supabase.from('billing_history').insert({
        tenant_id: invoice.tenant_id,
        organization_id: invoice.organization_id,
        event_type: 'payment_failed',
        entity_type: 'subscription_payment',
        entity_id: payment.id,
        description: `Payment attempt failed for invoice ${invoice.invoice_number}`,
        metadata: {
          payment_id: payment.id,
          invoice_id: invoiceId,
          amount,
          method: paymentMethod,
          reason: metadata?.error || 'Unknown error',
        },
      } as any)
    }

    return new Response(
      JSON.stringify({ success: true, payment }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Webhook processing error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
