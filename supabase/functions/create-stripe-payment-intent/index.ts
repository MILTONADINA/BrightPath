// Edge Function: Create Stripe Payment Intent
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";

import { corsHeaders } from "../_shared/cors.ts";
import { createSupabaseIdentifierLockStore } from "../_shared/identifier-rate-limit.ts";
import {
  stripeAmountToDecimal,
  toStripeAmount,
} from "../_shared/stripe-amount.ts";
import {
  reserveSubscriptionCollection,
} from "../_shared/subscription-collection-reservation.ts";
import { isTerminalInvoiceStatus } from "../initiate-mpesa-payment/payable-status.ts";
import {
  buildStripeIntentReservationKey,
  buildStripeIntentReservationRow,
  completeStripeIntentReservation,
  releaseStripeIntentReservation,
  reserveStripeIntent,
} from "./intent-reservation.ts";
import { evaluateRecoveredStripeIntent } from "./intent-recovery.ts";
import {
  cachedStripeIntentId,
  evaluateStripeIntentRetry,
} from "./pending-cooldown.ts";
import {
  buildStripeSubscriptionCollectionReference,
  handoffStripeSubscriptionCollection,
  retireStripeSubscriptionCollection,
  type StripeSubscriptionCollectionIdentity,
  type StripeSubscriptionCollectionStore,
} from "./subscription-collection-lifecycle.ts";

interface PaymentIntentRequest {
  amount: number;
  currency?: string;
  invoice_id: string;
  customer_email?: string;
  metadata?: Record<string, string>;
}

serve(async (req: Request) => {
  let releaseReservation: (() => Promise<void>) | null = null;
  let retireCollectionReservation: (() => Promise<void>) | null = null;
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // --- Verify JWT token ---
    const supabaseUrlAuth = Deno.env.get("SUPABASE_URL")!;
    const supabaseKeyAuth = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseClient = createClient(supabaseUrlAuth, supabaseKeyAuth);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabaseClient.auth
      .getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Get user's tenant_id from profile
    const { data: userProfile } = await supabaseClient
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    const userTenantId = userProfile?.tenant_id;

    // Fail-closed role gate (mirrors initiate-mpesa-payment). The service_role
    // key bypasses RLS and there is no NestJS guard, so without this ANY
    // authenticated tenant member (teacher/student) could mint live Stripe
    // PaymentIntents + pending subscription_payments rows against owner-billing
    // invoices. This fn services owner-subscription billing → finance tiers only.
    const { data: callerRoles } = await supabaseClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", userTenantId ?? "");
    const FIN_ROLES = ["owner", "admin", "finance", "bursar", "platform_admin"];
    const hasFinanceRole = (callerRoles ?? []).some((r) =>
      FIN_ROLES.includes(String(r?.role ?? "").toLowerCase())
    );
    if (!hasFinanceRole) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // NOTE: This edge function services OWNER SUBSCRIPTION billing only.
    // It writes to `subscription_payments` (NOT the student-fee `payments`
    // table). The stripe-webhook reconciles the matching subscription_payments
    // row by payment_reference (the Stripe PaymentIntent id).
    const body: PaymentIntentRequest = await req.json();
    // A client-supplied `amount` AND `currency` are deliberately ignored —
    // both are derived from the tenant-scoped invoice below. Trusting the
    // client currency while locking the amount to the invoice would let a
    // caller pass a zero-decimal currency (e.g. "ugx") to charge ~1/100th of
    // a USD invoice and still have stripe-webhook reconcile it as paid.
    const { invoice_id, customer_email, metadata } = body;

    if (!invoice_id) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: invoice_id",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Derive the amount from the tenant-scoped invoice — never trust the
    // client-supplied amount (a tenant could otherwise mark a subscription
    // invoice paid for any smaller amount), and reject cross-tenant ids (404).
    const { data: invoice } = await supabase
      .from("subscription_invoices")
      .select("total_amount, currency, status")
      .eq("id", invoice_id)
      .eq("tenant_id", userTenantId ?? "")
      .maybeSingle();
    if (!invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    // Never charge a terminal (paid/cancelled/void) invoice — a stale portal
    // 'Pay' button or replay would otherwise fire a fresh live Stripe charge
    // against an already-settled invoice. Mirrors initiate-mpesa-payment.
    if (isTerminalInvoiceStatus(invoice.status)) {
      return new Response(
        JSON.stringify({
          error: "Invoice is not payable",
          code: "INVOICE_NOT_PAYABLE",
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    // Charge the OUTSTANDING balance, never the full face value (mirrors
    // initiate-mpesa/airtel/mtn-payment). A 'partial' invoice already has
    // completed subscription_payments; charging total_amount would over-collect
    // the already-paid portion. FAIL CLOSED if the prior-payments read errors —
    // a null result would set alreadyPaid=0 and re-charge the full total.
    const { data: priorPaid, error: priorPaidError } = await supabase
      .from("subscription_payments")
      .select("amount")
      .eq("invoice_id", invoice_id)
      .eq("tenant_id", userTenantId ?? "")
      .eq("status", "completed");
    if (priorPaidError) {
      return new Response(
        JSON.stringify({
          error: "Could not verify prior payments; please retry",
          code: "PAYMENT_PRECHECK_FAILED",
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const alreadyPaid = (priorPaid ?? []).reduce(
      (sum: number, r: { amount: number | string }) => sum + Number(r.amount),
      0,
    );
    const amount =
      Math.round((Number(invoice.total_amount) - alreadyPaid) * 100) / 100;
    if (amount <= 0) {
      return new Response(
        JSON.stringify({
          error: "Invoice is already fully paid",
          code: "INVOICE_NOT_PAYABLE",
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    // Currency comes from the invoice too (schema default 'USD'), never the
    // client body — keeps the Stripe charge, minor-unit conversion, and the
    // persisted subscription_payments row all in the invoice's own currency.
    const currency = (invoice.currency ?? "usd").toLowerCase();
    // Convert to the smallest currency unit. NOT always x100: zero-decimal
    // currencies (UGX, RWF, XOF, XAF, KMF, GNF, …) bill in the major unit, so
    // x100 would charge the payer 100x. Mirrors the backend toStripeMinorUnit.
    const amountInSmallestUnit = toStripeAmount(amount, currency);
    const ledgerAmount = stripeAmountToDecimal(
      amountInSmallestUnit,
      currency,
    );

    // Stripe retains an idempotency result for roughly a day. Reusing the same
    // key after payment_intent.canceled returns that unusable canceled object,
    // so advance the deterministic generation from the latest locally recorded
    // cancellation. A read failure must not silently fall back to the old key.
    const { data: lastCancelledAttempt, error: cancelledAttemptError } =
      await supabase
        .from("subscription_payments")
        .select("payment_reference")
        .eq("invoice_id", invoice_id)
        .eq("tenant_id", userTenantId ?? "")
        .eq("payment_method", "card")
        .eq("status", "cancelled")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (cancelledAttemptError) {
      throw new Error(
        cancelledAttemptError.message ??
          "Canceled Stripe attempt lookup failed",
      );
    }

    // Claim the exact invoice/outstanding-balance attempt before contacting
    // Stripe. The same key is also sent to Stripe's idempotency layer, so both
    // our database and the provider converge on one live PaymentIntent.
    const reservationKey = buildStripeIntentReservationKey({
      tenantId: userTenantId ?? "",
      invoiceId: invoice_id,
      amountInMinor: amountInSmallestUnit,
      currency,
      retryAfterPaymentReference: lastCancelledAttempt?.payment_reference,
    });
    const localCollectionReference = buildStripeSubscriptionCollectionReference(
      reservationKey,
    );
    const reservationDeps = {
      insert: async (key: string) => {
        const { error } = await supabase.from("idempotency_keys").insert(
          buildStripeIntentReservationRow(key, userTenantId ?? ""),
        );
        return { error };
      },
      select: async (key: string) => {
        const { data, error } = await supabase
          .from("idempotency_keys")
          .select("response, status_code")
          .eq("key", key)
          .maybeSingle();
        return { data, error };
      },
      complete: async (key: string, response: unknown, statusCode: number) => {
        const { data, error } = await supabase
          .from("idempotency_keys")
          .update({ response, status_code: statusCode })
          .eq("key", key)
          .is("response", null)
          .select("key");
        return { data, error };
      },
      release: async (key: string) => {
        const { data, error } = await supabase
          .from("idempotency_keys")
          .delete()
          .eq("key", key)
          .is("response", null)
          .select("key");
        return { data, error };
      },
    };
    const collectionStore: StripeSubscriptionCollectionStore = {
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

    // Resolve a previously completed reservation before applying the generic
    // pending-payment cooldown. A lost response / 3DS reload must be able to
    // recover its original client secret, but only when the sole pending ledger
    // row is the exact card PaymentIntent cached by this reservation.
    const existingReservation = await reservationDeps.select(reservationKey);
    if (existingReservation.error) {
      throw new Error(
        existingReservation.error.message ??
          "Stripe intent reservation lookup failed",
      );
    }
    const cachedIntent = existingReservation.data?.response !== null &&
        existingReservation.data?.response !== undefined
      ? {
        response: existingReservation.data.response,
        statusCode: existingReservation.data.status_code ?? 200,
      }
      : null;
    const cachedPaymentIntentId = cachedIntent
      ? cachedStripeIntentId(cachedIntent)
      : null;
    const cachedAttemptLookup = cachedPaymentIntentId
      ? await supabase
        .from("subscription_payments")
        .select("payment_reference, payment_method, status")
        .eq("invoice_id", invoice_id)
        .eq("tenant_id", userTenantId ?? "")
        .eq("payment_reference", cachedPaymentIntentId)
        .maybeSingle()
      : { data: null, error: null };

    // Classify an exact retry/recovery before claiming a fresh collection slot.
    // This read is not the concurrency guard: a provider-neutral atomic
    // reservation below is still mandatory before any Stripe effect.
    const pendingLookup = await supabase
      .from("subscription_payments")
      .select("id, payment_reference, payment_method, amount, currency")
      .eq("invoice_id", invoice_id)
      .eq("tenant_id", userTenantId ?? "")
      .eq("status", "pending")
      .limit(2);
    const retryDecision = evaluateStripeIntentRetry(
      pendingLookup,
      cachedIntent,
      cachedAttemptLookup,
      { amount, currency },
    );
    if (retryDecision.kind === "replay") {
      return new Response(JSON.stringify(retryDecision.response), {
        status: retryDecision.statusCode,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    if (retryDecision.kind === "blocked") {
      return new Response(JSON.stringify(retryDecision.cooldown.body), {
        status: retryDecision.cooldown.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    if (retryDecision.kind === "recover") {
      if (!stripeSecretKey) {
        return new Response(
          JSON.stringify({
            error: "Stripe payment provider is not configured.",
            code: "PROVIDER_NOT_CONFIGURED",
          }),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      const recoveryStripe = new Stripe(stripeSecretKey, {
        apiVersion: "2023-10-16",
        httpClient: Stripe.createFetchHttpClient(),
      });
      const recoveredIntent = await recoveryStripe.paymentIntents.retrieve(
        retryDecision.paymentIntentId,
      );
      const recovery = evaluateRecoveredStripeIntent(
        retryDecision.paymentIntentId,
        recoveredIntent,
      );
      if (recovery.kind === "cancelled") {
        const { data: cancelledRows, error: cancelError } = await supabase
          .from("subscription_payments")
          .update({
            status: "cancelled",
            processed_at: new Date().toISOString(),
          })
          .eq("invoice_id", invoice_id)
          .eq("tenant_id", userTenantId ?? "")
          .eq("payment_reference", retryDecision.paymentIntentId)
          .eq("status", "pending")
          .select("id");
        if (cancelError || cancelledRows?.length !== 1) {
          throw new Error(
            cancelError?.message ?? "Canceled payment matched no pending row",
          );
        }
        await releaseStripeIntentReservation(reservationDeps, reservationKey);
        return new Response(
          JSON.stringify({
            error:
              "The prior payment intent was canceled; retry to create a new one",
            code: "PAYMENT_INTENT_CANCELED_RETRY",
          }),
          {
            status: 409,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      if (recovery.kind === "blocked") {
        return new Response(
          JSON.stringify({
            error: "The prior payment intent could not be recovered",
            code: recovery.code,
          }),
          {
            status: 409,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      try {
        await completeStripeIntentReservation(
          reservationDeps,
          reservationKey,
          200,
          recovery.response,
        );
      } catch (completionError) {
        console.error(
          "Stripe intent recovery cache completion error:",
          completionError,
        );
      }
      return new Response(JSON.stringify(recovery.response), {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    if (!stripeSecretKey) {
      // Fail-closed when the provider is not configured. Never fabricate a
      // success or insert a fabricated payment row.
      console.error(
        "[create-stripe-payment-intent] Stripe secret key not configured — failing closed",
      );
      return new Response(
        JSON.stringify({
          error: "Stripe payment provider is not configured.",
          code: "PROVIDER_NOT_CONFIGURED",
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const reservation = await reserveStripeIntent(
      reservationDeps,
      reservationKey,
    );
    if (reservation.status === "cached") {
      const racedRetry = evaluateStripeIntentRetry(
        pendingLookup,
        {
          response: reservation.response,
          statusCode: reservation.statusCode,
        },
        cachedAttemptLookup,
      );
      if (racedRetry.kind === "replay") {
        return new Response(JSON.stringify(racedRetry.response), {
          status: racedRetry.statusCode,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }
      const cooldown = racedRetry.kind === "blocked" ? racedRetry.cooldown : {
        blocked: true,
        status: 409,
        body: {
          error: "Payment intent state changed; please retry",
          code: "PAYMENT_STATE_MISMATCH",
        },
      };
      return new Response(JSON.stringify(cooldown.body), {
        status: cooldown.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    if (reservation.status === "in_flight") {
      return new Response(
        JSON.stringify({ error: "Payment initiation already in progress" }),
        {
          status: 409,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    releaseReservation = () =>
      releaseStripeIntentReservation(reservationDeps, reservationKey);

    // Claim the same provider-neutral subscription collection reservation used
    // by M-Pesa, Airtel, and MTN. The tagged row is durable before Stripe is
    // called, and the invoice-level partial unique index arbitrates even if two
    // isolates somehow bypass the short identifier lock.
    const collectionReservation = await reserveSubscriptionCollection({
      lockStore: createSupabaseIdentifierLockStore(supabase),
      tenantId: userTenantId ?? "",
      invoiceId: invoice_id,
      amount: ledgerAmount,
      currency,
      paymentMethod: "card",
      paymentReference: localCollectionReference,
      readPending: () =>
        supabase
          .from("subscription_payments")
          .select("id, payment_reference")
          .eq("tenant_id", userTenantId ?? "")
          .eq("invoice_id", invoice_id)
          .eq("status", "pending")
          .limit(2),
      readReservation: () =>
        supabase
          .from("subscription_payments")
          .select("id, payment_reference")
          .eq("tenant_id", userTenantId ?? "")
          .eq("invoice_id", invoice_id)
          .eq("payment_reference", localCollectionReference)
          .eq("status", "pending")
          .limit(2),
      insertPending: (row) =>
        supabase
          .from("subscription_payments")
          .insert(row)
          .select("id, payment_reference")
          .single(),
    });
    if (!collectionReservation.allowed) {
      await releaseReservation();
      releaseReservation = null;
      return new Response(
        JSON.stringify({
          error:
            "Another payment provider already reserved this invoice. Complete or cancel it before retrying.",
          code: "PAYMENT_IN_PROGRESS",
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const collectionIdentity: StripeSubscriptionCollectionIdentity = {
      id: collectionReservation.value.id,
      tenantId: userTenantId ?? "",
      invoiceId: invoice_id,
      localReference: localCollectionReference,
    };
    retireCollectionReservation = () =>
      retireStripeSubscriptionCollection(
        collectionStore,
        collectionIdentity,
        "failed",
      );

    // Production: Create actual Stripe Payment Intent
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2023-10-16",
      httpClient: Stripe.createFetchHttpClient(),
    });

    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount: amountInSmallestUnit,
        currency: currency.toLowerCase(),
        metadata: {
          invoice_id,
          ...metadata,
        },
        receipt_email: customer_email,
        automatic_payment_methods: {
          enabled: true,
        },
      },
      { idempotencyKey: reservationKey },
    );

    // Hand the exact pre-provider row to Stripe's canonical reference. Every
    // supabase-js write result is checked; a missing/errored handoff cannot be
    // mistaken for a successful ledger transition.
    await handoffStripeSubscriptionCollection(
      collectionStore,
      collectionIdentity,
      paymentIntent.id,
    );
    retireCollectionReservation = null;

    const responsePayload = {
      success: true,
      payment_intent_id: paymentIntent.id,
      client_secret: paymentIntent.client_secret,
    };
    try {
      await completeStripeIntentReservation(
        reservationDeps,
        reservationKey,
        200,
        responsePayload,
      );
    } catch (completionError) {
      // The provider intent and pending ledger row are already durable. Return
      // their usable secret; a later retry recovers the exact provider object
      // from that row instead of minting another charge.
      console.error(
        "Stripe intent reservation completion error:",
        completionError,
      );
    }
    releaseReservation = null;
    return new Response(
      JSON.stringify(responsePayload),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    if (retireCollectionReservation) {
      try {
        await retireCollectionReservation();
      } catch (retirementError) {
        console.error(
          "Stripe subscription collection retirement error:",
          retirementError,
        );
      }
    }
    if (releaseReservation) {
      try {
        await releaseReservation();
      } catch (releaseError) {
        console.error("Stripe intent reservation release error:", releaseError);
      }
    }
    console.error("Stripe payment error:", error);
    return new Response(
      JSON.stringify({
        error: "Payment intent creation failed",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});
