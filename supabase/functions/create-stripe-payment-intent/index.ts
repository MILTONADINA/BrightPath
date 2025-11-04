import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get("ALLOWED_ORIGIN") || "*",
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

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
      .from('stripe_settings' as any)
      .select('*')
      .eq('tenant_id', profile.tenant_id)
      .eq('is_enabled', true)
      .single();

    if (!stripeSettings) {
      throw new Error('Stripe not configured');
    }

    // Create payment intent
    const paymentIntentData = new URLSearchParams({
      amount: amount.toString(),
      currency: currency || 'usd',
      'metadata[invoice_id]': invoice_id || '',
      'metadata[user_id]': user.id,
      'metadata[tenant_id]': profile.tenant_id,
      ...Object.entries(metadata || {}).reduce((acc, [key, value]) => {
        acc[`metadata[${key}]`] = String(value);
        return acc;
      }, {} as Record<string, string>)
    });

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
      throw new Error(error.error?.message || 'Failed to create payment intent');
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
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
