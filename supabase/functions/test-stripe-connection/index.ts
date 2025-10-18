import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { secret_key } = await req.json();

    // Test Stripe API by listing payment methods (lightweight call)
    const stripeResponse = await fetch('https://api.stripe.com/v1/payment_methods?limit=1', {
      headers: {
        'Authorization': `Bearer ${secret_key}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    if (!stripeResponse.ok) {
      const error = await stripeResponse.json();
      return new Response(
        JSON.stringify({
          success: false,
          error: `Authentication failed: ${error.error?.message || 'Invalid API key'}`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await stripeResponse.json();

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Stripe connection successful',
        data: {
          api_version: data.object === 'list' ? 'valid' : 'unknown',
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Test error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
