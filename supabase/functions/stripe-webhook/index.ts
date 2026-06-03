// Edge Function: Stripe Webhook Handler
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";

// CORS configuration - allowed origins
const allowedOrigins = ["http://localhost:5173", "http://localhost:3000", "https://brightpath.app", "https://schoolhub.africa"];
const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
});

serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);
  
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

    if (!stripeSecretKey) {
      return new Response(JSON.stringify({ error: "Stripe not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2023-10-16",
      httpClient: Stripe.createFetchHttpClient(),
    });

    const signature = req.headers.get("stripe-signature");
    const body = await req.text();

    let event: Stripe.Event;

    if (webhookSecret && signature) {
      try {
        event = await stripe.webhooks.constructEventAsync(
          body,
          signature,
          webhookSecret
        );
      } catch (err) {
        console.error("Webhook signature verification failed:", err.message);
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else {
      // SECURITY: Reject if no webhook secret configured (Fix #5)
      console.error("STRIPE_WEBHOOK_SECRET not configured — rejecting unverified webhook");
      return new Response(JSON.stringify({ error: "Webhook secret not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Handle the event
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        await supabase
          .from("payments")
          .update({
            status: "completed",
            paid_at: new Date().toISOString(),
            metadata: { stripe_event_id: event.id },
          })
          .eq("transaction_reference", paymentIntent.id);

        // Update invoice status
        if (paymentIntent.metadata?.invoice_id) {
          await supabase
            .from("invoices")
            .update({ status: "paid", balance_due: 0 })
            .eq("id", paymentIntent.metadata.invoice_id);
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        await supabase
          .from("payments")
          .update({
            status: "failed",
            metadata: {
              stripe_event_id: event.id,
              failure_message: paymentIntent.last_payment_error?.message,
            },
          })
          .eq("transaction_reference", paymentIntent.id);
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;

        await supabase
          .from("payments")
          .update({
            status: "refunded",
            metadata: { stripe_event_id: event.id },
          })
          .eq("transaction_reference", charge.payment_intent);
        break;
      }

      default:
        console.warn(`Unhandled event type: ${event.type}`);
    }

    // Log webhook event
    await supabase
      .from("webhook_logs")
      .insert({
        provider: "stripe",
        event_type: event.type,
        event_id: event.id,
        payload: event.data.object,
        processed_at: new Date().toISOString(),
      })
      .catch(() => {});

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Stripe webhook error:", error);
    return new Response(
      JSON.stringify({ error: "Webhook processing failed" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
