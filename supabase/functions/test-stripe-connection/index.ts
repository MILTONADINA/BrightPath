import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { withCors } from "../_shared/cors-guard.ts";

serve(withCors(async (req) => {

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
          error: `Authentication failed: ${(error && typeof error === 'object' && 'error' in error && error.error && typeof error.error === 'object' && 'message' in error.error) ? String(error.error.message) : 'Invalid API key'}`,
        }),
        { headers: { 'Content-Type': 'application/json' } }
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
      { headers: { 'Content-Type': 'application/json' } }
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
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}));
