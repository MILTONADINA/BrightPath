import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withCors } from "../_shared/cors-guard.ts";

serve(withCors(async (req) => {

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const { amount, currency, invoice_id, metadata } = await req.json();

    // Get user's tenant
    const { data: profile } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!profile?.tenant_id) {
      throw new Error('User profile not found');
    }

    // Get Stripe settings
    const { data: stripeSettings } = await supabase
      .from('stripe_settings' as unknown)
      .select('*')
      .eq('tenant_id', profile.tenant_id)
      .eq('is_enabled', true)
      .single();

    if (!stripeSettings) {
      throw new Error('Stripe not configured');
    }

    // Create payment intent
    const paymentIntentData = new URLSearchParams();
    paymentIntentData.append('amount', amount.toString());
    paymentIntentData.append('currency', currency || 'usd');
    paymentIntentData.append('metadata[invoice_id]', invoice_id || '');
    paymentIntentData.append('metadata[user_id]', user.id);
    paymentIntentData.append('metadata[tenant_id]', profile.tenant_id);

    // Add additional metadata if provided
    if (metadata && typeof metadata === 'object') {
      Object.entries(metadata).forEach(([key, value]) => {
        paymentIntentData.append(`metadata[${key}]`, String(value));
      });
    }

    const stripeResponse = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${stripeSettings.secret_key}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: paymentIntentData,
    });

    if (!stripeResponse.ok) {
      const error = await stripeResponse.json();
      const errorMsg = (error && typeof error === 'object' && 'error' in error && error.error && typeof error.error === 'object' && 'message' in error.error) ? String(error.error.message) : 'Failed to create payment intent';
      throw new Error(errorMsg);
    }

    const paymentIntent = await stripeResponse.json();

    // Record pending payment
    if (invoice_id) {
      await supabase.from('payments').insert({
        tenant_id: profile.tenant_id,
        invoice_id,
        amount: amount / 100, // Convert from cents
        payment_method: 'card',
        reference_number: paymentIntent.id,
        status: 'pending',
        payment_data: paymentIntent,
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        client_secret: paymentIntent.client_secret,
        payment_intent_id: paymentIntent.id,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}));
