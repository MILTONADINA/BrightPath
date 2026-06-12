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

    // Reconcile a student-fee payment by PaymentIntent id. The settlement is
    // guarded by `fromStatus` so the transition is idempotent + monotonic: a
    // re-delivered event whose row is no longer in the expected source state
    // matches 0 rows and is a no-op. Returns the number of rows matched so the
    // caller can decide whether to try the subscription table instead.
    const reconcileFeePayment = async (
      paymentRef: string,
      fromStatus: string,
      data: Record<string, unknown>,
    ): Promise<number> => {
      const { data: rows } = await supabase
        .from("payments")
        .update(data)
        .eq("payment_reference", paymentRef)
        .eq("status", fromStatus)
        .select("id");
      return rows?.length ?? 0;
    };

    // Distinguish "row exists but is not in the expected source state" from
    // "no such fee row at all" so the caller only falls back to the
    // subscription flow for the latter. Without this, a re-delivered event on
    // an already-settled fee payment would spill into the subscription path.
    const feePaymentExists = async (paymentRef: string): Promise<boolean> => {
      const { data: row } = await supabase
        .from("payments")
        .select("id")
        .eq("payment_reference", paymentRef)
        .maybeSingle();
      return !!row;
    };

    // Reconcile an owner-subscription payment by PaymentIntent id. Guarded by
    // `fromStatus` for the same idempotency/monotonicity reason. Only real
    // subscription_payments columns are written (no metadata column exists).
    const reconcileSubscriptionPayment = async (
      paymentRef: string,
      fromStatus: string,
      status: string,
    ): Promise<void> => {
      const { data: subRows } = await supabase
        .from("subscription_payments")
        .update({
          status,
          processed_at: new Date().toISOString(),
        })
        .eq("payment_reference", paymentRef)
        .eq("status", fromStatus)
        .select("id, invoice_id");
      const subRow = subRows?.[0];
      // Nothing transitioned (replay / wrong source state) — do not touch the
      // invoice, or we would re-credit it.
      if (!subRow) return;
      // Credit the linked subscription invoice on success. subscription_invoices
      // is a full-payment model (no incremental amount_paid column): mark paid.
      if (status === "completed" && subRow.invoice_id) {
        await supabase
          .from("subscription_invoices")
          .update({ status: "paid", paid_at: new Date().toISOString() })
          .eq("id", subRow.invoice_id);
      }
    };

    // ------------------------------------------------------------------------
    // Idempotency gate (mirrors the mpesa-webhook pattern): persist the Stripe
    // event.id to webhook_logs.(provider,event_id) — a UNIQUE key — BEFORE any
    // settlement mutation. Stripe guarantees at-least-once delivery, so a
    // re-delivered payment_intent.succeeded (or one arriving after a refund)
    // would otherwise double-credit the invoice. The first delivery wins the
    // insert; a replay hits the unique violation (Postgres 23505) and we drop
    // it without mutating anything. Resolve the tenant up-front from the linked
    // payment row (created at initiation), so the dedup row is tenant-scoped.
    // ------------------------------------------------------------------------
    const eventObject = event.data.object as Record<string, unknown>;
    // The settlement key is the PaymentIntent id (it is what `payment_reference`
    // stores). For charge.* events the object id is the charge id, so prefer
    // its `payment_intent` field; for payment_intent.* events use the object id
    // directly. This MUST match the per-event reconcile key below so the dedup
    // row is resolved against the same payment row the settlement touches.
    const settleRef =
      (typeof eventObject.payment_intent === "string"
        ? eventObject.payment_intent
        : undefined) ??
      (typeof eventObject.id === "string" ? eventObject.id : undefined);

    let logTenantId: string | null = null;
    if (settleRef) {
      const { data: feePay } = await supabase
        .from("payments")
        .select("tenant_id")
        .eq("payment_reference", settleRef)
        .maybeSingle();
      logTenantId = feePay?.tenant_id ?? null;
      if (!logTenantId) {
        const { data: subPay } = await supabase
          .from("subscription_payments")
          .select("tenant_id")
          .eq("payment_reference", settleRef)
          .maybeSingle();
        logTenantId = subPay?.tenant_id ?? null;
      }
    }

    if (logTenantId) {
      const { error: dedupError } = await supabase
        .from("webhook_logs")
        .insert({
          tenant_id: logTenantId,
          provider: "stripe",
          event_type: event.type,
          event_id: event.id,
          payload: event.data.object,
          processed_at: new Date().toISOString(),
        });
      if (dedupError) {
        // 23505 = unique_violation -> this event.id was already processed.
        // Drop the replay BEFORE any settlement mutation.
        if (dedupError.code === "23505") {
          console.warn(
            `[Stripe Webhook] Duplicate event ${event.id} — already processed, dropping replay`,
          );
          return new Response(
            JSON.stringify({ received: true, duplicate: true }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
        // Any other insert error means we could not record the dedup key, so we
        // cannot safely settle (a later retry might double-process). Fail so
        // Stripe retries once the transient condition clears.
        console.error(`[Stripe Webhook] Dedup log insert failed for ${event.id}:`, dedupError);
        return new Response(
          JSON.stringify({ error: "Webhook processing failed" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    } else {
      console.warn(
        `[Stripe Webhook] Cannot resolve tenant for event ${event.id} (ref: ${settleRef ?? "(none)"}) — skipping settlement`,
      );
    }

    // Handle the event. Every fee-path UPDATE is scoped to its expected source
    // state so settlement is idempotent + monotonic:
    //   pending   -> completed   (succeeded)
    //   pending   -> failed      (payment_failed)
    //   completed -> refunded    (charge.refunded)
    // A refund can therefore never resurrect a payment to completed, and a
    // re-delivered succeeded after a refund matches 0 rows (no longer pending).
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        const matched = await reconcileFeePayment(paymentIntent.id, "pending", {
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
        } else if (!(await feePaymentExists(paymentIntent.id))) {
          // Only fall back to the subscription flow when there is genuinely no
          // fee row — not when the fee row exists but is already settled.
          await reconcileSubscriptionPayment(paymentIntent.id, "pending", "completed");
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        const matched = await reconcileFeePayment(paymentIntent.id, "pending", {
          status: "failed",
          metadata: {
            stripe_event_id: event.id,
            failure_message: paymentIntent.last_payment_error?.message,
          },
        });
        if (matched === 0 && !(await feePaymentExists(paymentIntent.id))) {
          await reconcileSubscriptionPayment(paymentIntent.id, "pending", "failed");
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const intentId =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : "";

        // A refund is only valid on a completed payment: guard the source state
        // as `completed`. This makes refunded->completed impossible and makes a
        // re-delivered refund a no-op (the row is already refunded).
        const matched = await reconcileFeePayment(intentId, "completed", {
          status: "refunded",
          metadata: { stripe_event_id: event.id },
        });
        if (matched === 0 && !(await feePaymentExists(intentId))) {
          await reconcileSubscriptionPayment(intentId, "completed", "refunded");
        }
        break;
      }

      default:
        console.warn(`Unhandled event type: ${event.type}`);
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
