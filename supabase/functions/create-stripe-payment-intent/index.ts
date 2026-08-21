// Edge Function: Create Stripe Payment Intent
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";

import { corsHeaders } from "../_shared/cors.ts";
import { toStripeAmount } from "../_shared/stripe-amount.ts";
import { evaluateRecoveredStripeIntent } from "./intent-recovery.ts";
import {
  handoffStripeSubscriptionCollection,
  retireStripeSubscriptionCollection,
  type StripeSubscriptionCollectionIdentity,
  type StripeSubscriptionCollectionStore,
} from "./subscription-collection-lifecycle.ts";
import {
  reserveStripeSubscriptionCollection,
} from "./subscription-collection-rpc.ts";

interface PaymentIntentRequest {
  amount: number;
  currency?: string;
  invoice_id: string;
  customer_email?: string;
  metadata?: Record<string, string>;
}

function jsonResponse(
  request: Request,
  status: number,
  body: Record<string, unknown>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(request.headers.get("origin")),
      "Content-Type": "application/json",
    },
  });
}

function collectionStore(
  // deno-lint-ignore no-explicit-any
  supabase: any,
): StripeSubscriptionCollectionStore {
  return {
    handoff: (identity, providerReference) =>
      supabase
        .from("subscription_payments")
        .update({ payment_reference: providerReference })
        .eq("id", identity.id)
        .eq("tenant_id", identity.tenantId)
        .eq("invoice_id", identity.invoiceId)
        .eq("payment_reference", identity.localReference)
        .eq("status", "pending")
        .select("id"),
    retire: (identity, status, processedAt) =>
      supabase
        .from("subscription_payments")
        .update({ status, processed_at: processedAt })
        .eq("id", identity.id)
        .eq("tenant_id", identity.tenantId)
        .eq("invoice_id", identity.invoiceId)
        .eq("payment_reference", identity.localReference)
        .eq("status", "pending")
        .select("id"),
  };
}

// supabase-js resolves RPC failures in `{ error }`; a canceled provider intent
// must durably release its pending row before a new collection can be reserved.
async function cancelRecoveredCollection(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  paymentReference: string,
): Promise<void> {
  const { data, error } = await supabase.rpc(
    "reconcile_stripe_subscription_payment",
    {
      p_payment_reference: paymentReference,
      p_from_status: "pending",
      p_status: "cancelled",
    },
  );
  if (error || !data || data.applied !== true) {
    throw new Error(
      error?.message ?? "Canceled Stripe collection matched no pending row",
    );
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse(req, 401, {
        error: "Missing authorization header",
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      token,
    );
    if (authError || !user) {
      return jsonResponse(req, 401, { error: "Unauthorized" });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();
    if (profileError || typeof profile?.tenant_id !== "string") {
      return jsonResponse(req, 403, { error: "Forbidden" });
    }
    const tenantId = profile.tenant_id;

    const { data: callerRoles, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", tenantId)
      // SECURITY: this collects a tenant-wide subscription invoice. A finance
      // role scoped to one organization must not control the tenant's SaaS bill.
      .is("organization_id", null);
    if (roleError) {
      return jsonResponse(req, 503, {
        error: "Could not verify payment authorization; please retry",
        code: "PAYMENT_PRECHECK_FAILED",
      });
    }
    const financeRoles = new Set([
      "owner",
      "admin",
      "finance",
      "bursar",
      "platform_admin",
    ]);
    const authorized = (callerRoles ?? []).some((row) =>
      financeRoles.has(String(row?.role ?? "").toLowerCase())
    );
    if (!authorized) return jsonResponse(req, 403, { error: "Forbidden" });

    const body: PaymentIntentRequest = await req.json();
    const { invoice_id, customer_email, metadata } = body;
    if (!invoice_id) {
      return jsonResponse(req, 400, {
        error: "Missing required fields: invoice_id",
      });
    }

    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeSecretKey) {
      console.error(
        "[create-stripe-payment-intent] Stripe secret key not configured",
      );
      return jsonResponse(req, 503, {
        error: "Stripe payment provider is not configured.",
        code: "PROVIDER_NOT_CONFIGURED",
      });
    }

    // This RPC is the money snapshot and collection claim. PostgreSQL locks the
    // tenant invoice, derives outstanding coverage from Decimal completed rows,
    // and inserts the pending row in one transaction. No stale application read
    // is ever dispatched to Stripe.
    const reservation = await reserveStripeSubscriptionCollection(
      supabase,
      invoice_id,
      tenantId,
    );
    if (reservation.outcome === "not_found") {
      return jsonResponse(req, 404, { error: "Invoice not found" });
    }
    if (reservation.outcome === "not_payable") {
      return jsonResponse(req, 409, {
        error: "Invoice is not payable",
        code: "INVOICE_NOT_PAYABLE",
      });
    }
    if (reservation.outcome === "in_progress") {
      return jsonResponse(req, 409, {
        error:
          "Another payment provider already reserved this invoice. Complete or cancel it before retrying.",
        code: "PAYMENT_IN_PROGRESS",
      });
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2023-10-16",
      httpClient: Stripe.createFetchHttpClient(),
    });

    if (reservation.outcome === "recover") {
      const recoveredIntent = await stripe.paymentIntents.retrieve(
        reservation.paymentReference,
      );
      const recovery = evaluateRecoveredStripeIntent(
        reservation.paymentReference,
        recoveredIntent,
      );
      if (recovery.kind === "cancelled") {
        await cancelRecoveredCollection(
          supabase,
          reservation.paymentReference,
        );
        return jsonResponse(req, 409, {
          error:
            "The prior payment intent was canceled; retry to create a new one",
          code: "PAYMENT_INTENT_CANCELED_RETRY",
        });
      }
      if (recovery.kind === "blocked") {
        return jsonResponse(req, 409, {
          error: "The prior payment intent could not be recovered",
          code: recovery.code,
        });
      }
      return jsonResponse(req, 200, recovery.response);
    }

    const currency = reservation.currency.toLowerCase();
    const amountInSmallestUnit = toStripeAmount(
      reservation.amount,
      currency,
    );
    const identity: StripeSubscriptionCollectionIdentity = {
      id: reservation.paymentId,
      tenantId,
      invoiceId: invoice_id,
      localReference: reservation.paymentReference,
    };

    // A resume follows a failed reference handoff. Reissuing the same create
    // with the embedded idempotency key returns Stripe's original PaymentIntent;
    // the exact durable sentinel row can then be repaired without a new charge.
    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount: amountInSmallestUnit,
        currency,
        metadata: {
          ...metadata,
          invoice_id,
        },
        receipt_email: customer_email,
        automatic_payment_methods: { enabled: true },
      },
      { idempotencyKey: reservation.reservationKey },
    );

    if (!paymentIntent.id || !paymentIntent.client_secret) {
      // This is a definitive unusable provider response, not an ambiguous
      // transport/handoff failure. Retire it so a legitimate new attempt can
      // reserve a fresh idempotency generation.
      await retireStripeSubscriptionCollection(
        collectionStore(supabase),
        identity,
        "failed",
      );
      return jsonResponse(req, 502, {
        error: "Stripe returned an unusable payment intent",
        code: "PROVIDER_RESPONSE_INVALID",
      });
    }

    // Do not retire this sentinel if the checked write fails. A later request
    // reissues the idempotent create above and repairs this exact row.
    await handoffStripeSubscriptionCollection(
      collectionStore(supabase),
      identity,
      paymentIntent.id,
    );

    return jsonResponse(req, 200, {
      success: true,
      payment_intent_id: paymentIntent.id,
      client_secret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error("Stripe payment error:", error);
    return jsonResponse(req, 500, {
      error: "Payment intent creation failed",
    });
  }
});
