import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.58.0'
import { withCors } from "../_shared/cors-guard.ts";
import { withRateLimit } from "../_shared/rate-limiter-edge.ts";
import { isMockPaymentsEnabled } from "../_shared/mock-auth.ts";
import { checkMockIdempotencyKey, storeMockIdempotencyKey } from "../_shared/mock-idempotency.ts";

Deno.serve(withRateLimit(withCors(async (req) => {

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const webhookSecret = Deno.env.get('WEBHOOK_SECRET')
    const supabase = createClient(supabaseUrl, supabaseKey)

    const payload = await req.json()

    // Validate webhook signature
    const signature = req.headers.get('x-webhook-signature')

    // In mock mode, skip real signature verification
    if (!isMockPaymentsEnabled() && webhookSecret && signature) {
      const { verifyWebhookSignature } = await import('../_shared/webhook-validator.ts')
      const payloadString = JSON.stringify(payload)
      const isValid = await verifyWebhookSignature(payloadString, signature, webhookSecret)

      if (!isValid) {
        return new Response(
          JSON.stringify({ error: 'Invalid webhook signature' }),
          { headers: { 'Content-Type': 'application/json' }, status: 401 }
        )
      }
    } else if (isMockPaymentsEnabled() && !signature) {
      // In mock mode, require signature header (even if not validated)
      return new Response(
        JSON.stringify({ error: 'Missing webhook signature' }),
        { headers: { 'Content-Type': 'application/json' }, status: 401 }
      )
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

    // Check idempotency (prevent duplicate processing)
    const idempotencyKey = `subscription_payment:${transactionRef}`;
    if (isMockPaymentsEnabled()) {
      const { exists, response } = await checkMockIdempotencyKey(idempotencyKey);
      if (exists) {
        console.log('Payment already processed (mock):', transactionRef);
        return new Response(
          JSON.stringify(response),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
    } else {
      const { data: existingPayment } = await supabase
        .from('subscription_payments')
        .select('id')
        .eq('transaction_ref', transactionRef)
        .maybeSingle();

      if (existingPayment) {
        console.log('Payment already processed:', transactionRef);
        return new Response(
          JSON.stringify({ success: true, status: 'already_processed' }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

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
      } as unknown)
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
        } as unknown)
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
      } as unknown)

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
      } as unknown)
    }

    const successResponse = { success: true, payment };

    // Store idempotency key in mock mode
    if (isMockPaymentsEnabled()) {
      await storeMockIdempotencyKey(idempotencyKey, successResponse);
    }

    return new Response(
      JSON.stringify(successResponse),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Webhook processing error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { 'Content-Type': 'application/json' }, status: 500 }
    )
  }
}), { maxRequests: 15, windowMs: 60000, keyPrefix: 'subscription-payment-webhook' })) // 15 req/min per IP
