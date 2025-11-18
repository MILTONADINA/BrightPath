import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from 'https://esm.sh/stripe@14.21.0?target=deno';
import { isMockPaymentsEnabled, mockStripeVerifySignature } from "../_shared/mock-auth.ts";
import { checkMockIdempotencyKey, storeMockIdempotencyKey } from "../_shared/mock-idempotency.ts";
import { withRateLimit } from "../_shared/rate-limiter-edge.ts";
import { withRetry } from "../_shared/webhook-retry.ts";
import { logOverpayment } from "../_shared/payment-security.ts";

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

  // Always allow Stripe webhooks
  allowedOrigins.push("https://api.stripe.com");

  const isAllowed = origin && allowedOrigins.some(allowed => {
    if (allowed.includes('*')) {
      const regex = new RegExp('^' + allowed.replace(/\*/g, '.*').replace(/\./g, '\\.') + '$');
      return regex.test(origin);
    }
    return origin === allowed;
  });

  return {
    'Access-Control-Allow-Origin': isAllowed ? origin : "",
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, stripe-signature',
    'Vary': 'Origin',
  };
}

serve(withRateLimit(async (req) => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders, status: 200 });
  }

  try {
    const signature = req.headers.get('stripe-signature');
    const body = await req.text();

    let event: unknown;

    // In mock mode, use mock verification
    if (isMockPaymentsEnabled()) {
      const mockResult = mockStripeVerifySignature(body, signature);
      if (!mockResult.valid) {
        console.error('Mock signature verification failed:', mockResult.error);
        return new Response(
          JSON.stringify({ error: mockResult.error || 'Invalid signature' }),
          {
            status: 401,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        );
      }
      event = mockResult.event;
    } else {
      // Real mode - verify with Stripe
      const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
      if (!webhookSecret) {
        console.error('STRIPE_WEBHOOK_SECRET not configured');
        return new Response(
          JSON.stringify({ error: 'Webhook secret not configured' }),
          {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        );
      }

      if (!signature) {
        console.error('Missing stripe-signature header');
        return new Response(
          JSON.stringify({ error: 'Missing signature' }),
          {
            status: 401,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        );
      }

      // Verify signature using Stripe library
      const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
        apiVersion: '2023-10-16',
      });

      try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
      } catch (err) {
        console.error('Webhook signature verification failed:', err instanceof Error ? err.message : 'Unknown error');
        return new Response(
          JSON.stringify({ error: 'Invalid signature' }),
          {
            status: 401,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        );
      }
    }

    // Initialize Supabase client with service role for webhook processing
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Check idempotency - prevent duplicate processing
    const idempotencyKey = `stripe_event:${event.id}`;
    if (isMockPaymentsEnabled()) {
      const { exists, response } = await checkMockIdempotencyKey(idempotencyKey);
      if (exists) {
        console.log('Webhook event already processed (mock):', event.id);
        return new Response(
          JSON.stringify(response),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } else {
      const { data: existingEvent } = await supabase
        .from('stripe_webhook_events')
        .select('id, processed_at')
        .eq('event_id', event.id)
        .maybeSingle();

      if (existingEvent) {
        console.log('Webhook event already processed:', event.id);
        return new Response(
          JSON.stringify({ received: true, status: 'already_processed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Record event for idempotency
      await supabase
        .from('stripe_webhook_events')
        .insert({
          event_id: event.id,
          event_type: event.type,
          processed_at: new Date().toISOString(),
        });
    }

    console.log('Stripe webhook received:', event.type, 'Event ID:', event.id);

    // Handle checkout.session.completed (for Stripe Checkout redirect flow)
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const invoiceId = session.metadata?.invoice_id;
      const tenantId = session.metadata?.tenant_id;

      if (!invoiceId || !tenantId) {
        console.error('Missing metadata in checkout session');
        return new Response(JSON.stringify({ received: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Retrieve the payment intent from the session
      const paymentIntentId = session.payment_intent;
      if (!paymentIntentId || typeof paymentIntentId !== 'string') {
        console.error('Missing payment_intent in checkout session');
        return new Response(JSON.stringify({ received: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Fetch payment intent details from Stripe
      const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
        apiVersion: '2023-10-16',
      });

      let paymentIntent;
      try {
        paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      } catch (err) {
        console.error('Failed to retrieve payment intent:', err);
        return new Response(JSON.stringify({ received: true, error: 'Failed to retrieve payment intent' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Process payment similar to payment_intent.succeeded
      const amount = paymentIntent.amount / 100; // Convert from cents

      // Update payment record with retry logic
      const paymentUpdateResult = await withRetry(async () => {
        const { error } = await supabase
          .from('payments')
          .update({
            status: 'completed',
            paid_at: new Date().toISOString(),
            payment_data: {
              paymentIntent: paymentIntent,
              checkoutSession: session,
            },
          })
          .eq('payment_reference', `STRIPE-${paymentIntentId}`)
          .or(`metadata->>'checkoutSessionId'.eq.${session.id}`);

        if (error) throw error;
      }, { maxRetries: 3 });

      if (!paymentUpdateResult.success) {
        console.error('Error updating payment after retries:', paymentUpdateResult.error);
        // Continue processing - we'll log the error but not fail the webhook
      }

      // Get invoice details
      const { data: invoice } = await supabase
        .from('invoices')
        .select('*, students!inner(profile_id)')
        .eq('id', invoiceId)
        .single();

      if (invoice) {
        const outstandingBalance = invoice.total_amount - (invoice.paid_amount || 0);

        // SECURITY: Validate payment amount
        const TOLERANCE = 0.01;
        if (amount > outstandingBalance + TOLERANCE) {
          console.error('Payment amount validation failed:', {
            invoice_id: invoiceId,
            payment_amount: amount,
            outstanding_balance: outstandingBalance,
            overpayment: amount - outstandingBalance,
          });

          await logOverpayment({
            invoice_id: invoiceId,
            tenant_id: tenantId,
            payment_amount: amount,
            outstanding_balance: outstandingBalance,
            overpayment: amount - outstandingBalance,
            provider: "stripe",
            provider_reference: paymentIntentId,
          });

          return new Response(
            JSON.stringify({
              error: 'Payment amount exceeds invoice balance',
              received: true,
              requires_review: true,
            }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
          );
        }

        const newPaidAmount = (invoice.paid_amount || 0) + amount;
        const newBalance = invoice.total_amount - newPaidAmount;
        const newStatus = newBalance <= 0 ? 'paid' : newPaidAmount > 0 ? 'partial' : 'pending';

        // Update invoice with retry logic
        const invoiceUpdateResult = await withRetry(async () => {
          const { error } = await supabase
            .from('invoices')
            .update({
              paid_amount: newPaidAmount,
              balance: newBalance,
              status: newStatus,
            })
            .eq('id', invoiceId);

          if (error) throw error;
        }, { maxRetries: 3 });

        if (!invoiceUpdateResult.success) {
          console.error('Failed to update invoice after retries:', invoiceUpdateResult.error);
          throw invoiceUpdateResult.error;
        }

        // Generate receipt with retry
        const { data: receipt_number_data, error: rpc_error } = await supabase.rpc('generate_receipt_number', { p_tenant_id: tenantId });
        if (rpc_error) throw rpc_error;

        await withRetry(async () => {
          const { error } = await supabase.from('receipts').insert({
            tenant_id: tenantId,
            invoice_id: invoiceId,
            receipt_number: receipt_number_data,
            amount_paid: amount,
            payment_method: 'card',
            reference_number: paymentIntentId,
          });

          if (error) throw error;
        }, { maxRetries: 3 });

        // Create notification (best effort)
        await withRetry(async () => {
          const { error } = await supabase.from('notifications').insert({
            tenant_id: tenantId,
            user_id: invoice.students.profile_id,
            type: 'payment_success',
            title: 'Payment Received',
            message: `Your payment of ${amount} has been received. Receipt: ${receipt_number_data}`,
          });

          if (error) throw error;
        }, { maxRetries: 2 }).catch(err => {
          console.warn('Failed to create notification (non-critical):', err);
        });
      }
    }

    // Handle payment_intent.succeeded (for Stripe Elements embedded flow)
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object;
      const invoiceId = paymentIntent.metadata?.invoice_id;
      const tenantId = paymentIntent.metadata?.tenant_id;

      if (!invoiceId || !tenantId) {
        console.error('Missing metadata in payment intent');
        return new Response(JSON.stringify({ received: true }), {
          headers: { 'Content-Type': 'application/json' }
        });
      }

      // Update payment record with retry logic
      const paymentUpdateResult = await withRetry(async () => {
        const { error } = await supabase
          .from('payments')
          .update({
            status: 'completed',
            payment_data: paymentIntent,
          })
          .eq('reference_number', paymentIntent.id)
          .eq('tenant_id', tenantId);

        if (error) throw error;
      }, { maxRetries: 3 });

      if (!paymentUpdateResult.success) {
        console.error('Error updating payment after retries:', paymentUpdateResult.error);
        // Continue processing - we'll log the error but not fail the webhook
      }

      // Get invoice details
      const { data: invoice } = await supabase
        .from('invoices')
        .select('*, students!inner(profile_id)')
        .eq('id', invoiceId)
        .single();

      if (invoice) {
        const amount = paymentIntent.amount / 100; // Convert from cents
        const outstandingBalance = invoice.total_amount - (invoice.paid_amount || 0);

        // SECURITY: Validate payment amount
        // Allow small tolerance (1 cent) for rounding errors
        const TOLERANCE = 0.01;
        if (amount > outstandingBalance + TOLERANCE) {
          console.error('Payment amount validation failed:', {
            invoice_id: invoiceId,
            payment_amount: amount,
            outstanding_balance: outstandingBalance,
            overpayment: amount - outstandingBalance,
          });

          // Log suspicious transaction to security audit
          await logOverpayment({
            invoice_id: invoiceId,
            tenant_id: tenantId,
            payment_amount: amount,
            outstanding_balance: outstandingBalance,
            overpayment: amount - outstandingBalance,
            provider: "stripe",
            provider_reference: paymentIntent.id,
          });

          return new Response(
            JSON.stringify({
              error: 'Payment amount exceeds invoice balance',
              received: true,
              requires_review: true,
            }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
          );
        }

        const newPaidAmount = (invoice.paid_amount || 0) + amount;
        const newBalance = invoice.total_amount - newPaidAmount;
        const newStatus = newBalance <= 0 ? 'paid' : newPaidAmount > 0 ? 'partial' : 'pending';

        // Update invoice with retry logic
        const invoiceUpdateResult = await withRetry(async () => {
          const { error } = await supabase
            .from('invoices')
            .update({
              paid_amount: newPaidAmount,
              balance: newBalance,
              status: newStatus,
            })
            .eq('id', invoiceId);

          if (error) throw error;
        }, { maxRetries: 3 });

        if (!invoiceUpdateResult.success) {
          console.error('Failed to update invoice after retries:', invoiceUpdateResult.error);
          throw invoiceUpdateResult.error; // This is critical, so fail the webhook
        }

        // Generate receipt with retry
        const { data: receipt_number_data, error: rpc_error } = await supabase.rpc('generate_receipt_number', { p_tenant_id: tenantId });
        if (rpc_error) throw rpc_error;

        await withRetry(async () => {
          const { error } = await supabase.from('receipts').insert({
            tenant_id: tenantId,
            invoice_id: invoiceId,
            receipt_number: receipt_number_data,
            amount_paid: amount,
            payment_method: 'card',
            reference_number: paymentIntent.id,
          });

          if (error) throw error;
        }, { maxRetries: 3 });

        // Create notification (best effort, don't fail webhook if it fails)
        await withRetry(async () => {
          const { error } = await supabase.from('notifications').insert({
            tenant_id: tenantId,
            user_id: invoice.students.profile_id,
            type: 'payment_success',
            title: 'Payment Received',
            message: `Your payment of ${amount} has been received. Receipt: ${receipt_number_data}`,
          });

          if (error) throw error;
        }, { maxRetries: 2 }).catch(err => {
          console.warn('Failed to create notification (non-critical):', err);
        });
      }
    }

    const successResponse = { received: true };

    // Store idempotency key in mock mode
    if (isMockPaymentsEnabled()) {
      await storeMockIdempotencyKey(idempotencyKey, successResponse);
    }

    return new Response(
      JSON.stringify(successResponse),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Webhook processing error:', error instanceof Error ? error.message : 'Unknown error');
    return new Response(
      JSON.stringify({ error: 'Webhook processing failed' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
}, { maxRequests: 20, windowMs: 60000, keyPrefix: 'stripe-webhook' })); // 20 req/min per IP
