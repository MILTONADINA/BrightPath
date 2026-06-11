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

    // This endpoint reconciles TWO independent flows that both deliver to the
    // same Stripe account webhook:
    //   1. Student-fee payments  -> `payments` table (created by the backend
    //      /finance gateway path), keyed by `payment_reference`.
    //   2. Owner-subscription payments -> `subscription_payments` table
    //      (created by create-stripe-payment-intent), keyed by
    //      `payment_reference`.
    // The Stripe PaymentIntent id is globally unique, so we reconcile the
    // student-fee `payments` row first and, only if no such row exists, fall
    // back to the subscription row. This keeps the initiation->webhook flow
    // consistent for both without cross-wiring them.

    // Reconcile a student-fee payment by PaymentIntent id. Returns the number
    // of rows matched so the caller can decide whether to try the subscription
    // table instead.
    const reconcileFeePayment = async (
      paymentRef: string,
      data: Record<string, unknown>,
    ): Promise<number> => {
      const { data: rows } = await supabase
        .from("payments")
        .update(data)
        .eq("payment_reference", paymentRef)
        .select("id");
      return rows?.length ?? 0;
    };

    // Reconcile an owner-subscription payment by PaymentIntent id. Only real
    // subscription_payments columns are written (no metadata column exists).
    const reconcileSubscriptionPayment = async (
      paymentRef: string,
      status: string,
    ): Promise<void> => {
      const { data: subRows } = await supabase
        .from("subscription_payments")
        .update({
          status,
          processed_at: new Date().toISOString(),
        })
        .eq("payment_reference", paymentRef)
        .select("id, invoice_id");
      const subRow = subRows?.[0];
      // Credit the linked subscription invoice on success. subscription_invoices
      // is a full-payment model (no incremental amount_paid column): mark paid.
      if (status === "completed" && subRow?.invoice_id) {
        await supabase
          .from("subscription_invoices")
          .update({ status: "paid", paid_at: new Date().toISOString() })
          .eq("id", subRow.invoice_id);
      }
    };

    // Handle the event
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        const matched = await reconcileFeePayment(paymentIntent.id, {
          status: "completed",
          paid_at: new Date().toISOString(),
          metadata: { stripe_event_id: event.id },
        });

        if (matched > 0) {
          // Student-fee invoice status update.
          if (paymentIntent.metadata?.invoice_id) {
            await supabase
              .from("invoices")
              .update({ status: "paid", balance: 0 })
              .eq("id", paymentIntent.metadata.invoice_id);
          }
        } else {
          // Owner-subscription flow.
          await reconcileSubscriptionPayment(paymentIntent.id, "completed");
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        const matched = await reconcileFeePayment(paymentIntent.id, {
          status: "failed",
          metadata: {
            stripe_event_id: event.id,
            failure_message: paymentIntent.last_payment_error?.message,
          },
        });
        if (matched === 0) {
          await reconcileSubscriptionPayment(paymentIntent.id, "failed");
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const intentId =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : "";

        const matched = await reconcileFeePayment(intentId, {
          status: "refunded",
          metadata: { stripe_event_id: event.id },
        });
        if (matched === 0) {
          await reconcileSubscriptionPayment(intentId, "refunded");
        }
        break;
      }

      default:
        console.warn(`Unhandled event type: ${event.type}`);
    }

    // Log webhook event with the resolved tenant_id (F-064). Resolve from the
    // linked payment row (student-fee `payments`, else owner-subscription
    // `subscription_payments`) by the PaymentIntent / charge id. Skip the log
    // row with a warning rather than writing a null-tenant row.
    const logObject = event.data.object as Record<string, unknown>;
    const logRef =
      (typeof logObject.id === "string" ? logObject.id : undefined) ??
      (typeof logObject.payment_intent === "string"
        ? logObject.payment_intent
        : undefined);

    let logTenantId: string | null = null;
    if (logRef) {
      const { data: feePay } = await supabase
        .from("payments")
        .select("tenant_id")
        .eq("payment_reference", logRef)
        .maybeSingle();
      logTenantId = feePay?.tenant_id ?? null;
      if (!logTenantId) {
        const { data: subPay } = await supabase
          .from("subscription_payments")
          .select("tenant_id")
          .eq("payment_reference", logRef)
          .maybeSingle();
        logTenantId = subPay?.tenant_id ?? null;
      }
    }

    if (logTenantId) {
      await supabase
        .from("webhook_logs")
        .insert({
          tenant_id: logTenantId,
          provider: "stripe",
          event_type: event.type,
          event_id: event.id,
          payload: event.data.object,
          processed_at: new Date().toISOString(),
        })
        .catch(() => {});
    } else {
      console.warn(
        `[Stripe Webhook] Cannot resolve tenant for event ${event.id} (ref: ${logRef ?? "(none)"}) — skipping webhook_logs insert`,
      );
    }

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
