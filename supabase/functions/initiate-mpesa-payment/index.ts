// Edge Function: Initiate M-Pesa Payment
// Integrates with Safaricom Daraja API for STK Push
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createSupabaseIdentifierLockStore } from "../_shared/identifier-rate-limit.ts";
import { paymentPrecheckUnavailable } from "../_shared/payment-precheck.ts";
import {
  decimalMinorUnits,
  positiveWholeProviderUnits,
} from "../_shared/exact-money.ts";
import { hasSubscriptionCollectionRole } from "../_shared/subscription-payment-roles.ts";
import {
  appendMpesaReservationHint,
  MPESA_HANDOFF_ALIAS_PROVIDER,
  persistMpesaReferenceHandoff,
} from "../_shared/mpesa-reference-handoff.ts";
import {
  requireExactSubscriptionReservationWrite,
  reserveSubscriptionCollection,
} from "../_shared/subscription-collection-reservation.ts";
import { resolveMpesaCallbackUrl } from "./callback-url.ts";
import { resolveMpesaProviderConfig } from "./provider-config.ts";
import { isTerminalInvoiceStatus } from "./payable-status.ts";
import { isMpesaSupportedCurrency } from "./currency-guard.ts";
import { isWholeKesAmount } from "./whole-kes.ts";
import {
  computeOutstandingBalance,
  reservationRevalidationFailure,
  revalidateReservedOutstanding,
} from "./outstanding-revalidation.ts";
// Centralized CORS allowlist (../_shared/cors.ts) — includes the deployed
// portal origin https://bright-path-ten.vercel.app. A local hardcoded list
// here previously fell back to http://localhost:5173, which broke the owner
// M-Pesa subscription flow in production (browser blocked the response).
import { corsHeaders } from "../_shared/cors.ts";

interface MpesaRequest {
  phone_number: string;
  invoice_id: string;
  account_reference?: string;
  description?: string;
}

interface MpesaTokenResponse {
  access_token: string;
  expires_in: string;
}

interface StkPushResponse {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
}

serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...cors, "Content-Type": "application/json" },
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
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Get user's tenant_id from profile. Supabase SELECTs resolve with
    // `{ error }`; an outage is not evidence that the caller has no tenant.
    const { data: userProfile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return paymentPrecheckUnavailable(cors);
    }
    if (!userProfile?.tenant_id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const userTenantId = userProfile.tenant_id;

    // Fail-closed role gate (mirrors send-payment-reminder / generate-subscription-
    // invoice). The service_role key bypasses RLS and there is no NestJS guard, so
    // without this ANY authenticated user could trigger an STK Push against an
    // invoice. This fn services owner-subscription billing → finance tiers only.
    const { data: callerRoles, error: rolesError } = await supabaseClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", userTenantId ?? "")
      // SECURITY: this collects a tenant-wide subscription invoice. A finance
      // role scoped to one organization must not control the tenant's SaaS bill.
      .is("organization_id", null);
    // A failed role read is an outage, never the same answer as no qualifying
    // role. Treating null data as an empty set fabricated a 403.
    if (rolesError) {
      return paymentPrecheckUnavailable(cors);
    }
    const hasFinanceRole = hasSubscriptionCollectionRole(callerRoles);
    if (!hasFinanceRole) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Parse request body. NOTE: a client-supplied `amount` is deliberately
    // ignored — the charge is derived from the invoice server-side (below).
    const body: MpesaRequest = await req.json();
    const { phone_number, invoice_id, account_reference, description } = body;

    if (!phone_number || !invoice_id) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: phone_number, invoice_id",
        }),
        {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Resolve the invoice scoped to the caller's tenant and derive the amount
    // from it. Trusting the client-supplied amount would let a tenant mark a
    // subscription invoice 'paid' by paying any smaller amount; scoping by
    // tenant also rejects cross-tenant invoice ids (404).
    const { data: invoice, error: invoiceError } = await supabaseClient
      .from("subscription_invoices")
      .select("total_amount, currency, status")
      .eq("id", invoice_id)
      .eq("tenant_id", userTenantId ?? "")
      .maybeSingle();

    // A failed invoice SELECT must be retried; it must not masquerade as a
    // successful empty result and fabricate an "Invoice not found" response.
    if (invoiceError) {
      return paymentPrecheckUnavailable(cors);
    }

    if (!invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    // Reject terminal (already-settled / voided) invoices BEFORE the double-tap
    // guard. Once an invoice is 'paid' no pending row exists, so the 2-minute
    // window would otherwise wave a re-charge through and collect money against a
    // settled invoice. 'partial'/'draft'/'sent' stay payable (top-ups allowed).
    if (isTerminalInvoiceStatus(invoice.status)) {
      return new Response(
        JSON.stringify({
          error: "Invoice is not payable",
          code: "INVOICE_NOT_PAYABLE",
        }),
        {
          status: 409,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Charge the OUTSTANDING balance, never the full face value (mirrors
    // initiate-airtel/mtn-payment). A 'partial' invoice already has completed
    // subscription_payments, so charging total_amount would over-collect the
    // already-paid portion. FAIL CLOSED if the prior-payments read errors — a
    // null result would set alreadyPaid=0 and re-charge the full total.
    const { data: priorPaid, error: priorPaidError } = await supabaseClient
      .from("subscription_payments")
      .select("amount")
      .eq("invoice_id", invoice_id)
      .eq("status", "completed");
    if (priorPaidError) {
      return new Response(
        JSON.stringify({
          error: "Could not verify prior payments; please retry",
          code: "PAYMENT_PRECHECK_FAILED",
        }),
        {
          status: 503,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }
    const outstandingAmount = computeOutstandingBalance(
      invoice.total_amount,
      priorPaid,
    );
    if (outstandingAmount === null) {
      return paymentPrecheckUnavailable(cors);
    }
    const outstandingMinor = decimalMinorUnits(outstandingAmount);
    if (outstandingMinor === null) {
      return paymentPrecheckUnavailable(cors);
    }
    if (outstandingMinor <= 0n) {
      return new Response(
        JSON.stringify({
          error: "Invoice is already fully paid",
          code: "INVOICE_NOT_PAYABLE",
        }),
        {
          status: 409,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Fail-closed on currency mismatch — mirrors initiate-mtn-payment. M-Pesa
    // (Safaricom Daraja) only settles in KES and no FX-conversion is wired in
    // here. invoice.currency schema-defaults to 'USD', so charging a USD
    // invoice's numeric amount as KES would collect the wrong value while
    // mpesa-webhook still marks the invoice paid. Reject anything that isn't
    // already KES and route it to card/Stripe.
    if (!isMpesaSupportedCurrency(invoice.currency)) {
      return new Response(
        JSON.stringify({
          error:
            "M-Pesa only supports KES-denominated invoices; use card/Stripe for this invoice.",
          code: "CURRENCY_NOT_SUPPORTED",
        }),
        {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Daraja accepts whole KES. The old Math.round changed the invoice debt
    // (480.50 became 481; 350.25 became 350) in both the reservation and STK
    // request. Reject fractional ledger balances until an explicit rounding
    // adjustment exists; never settle a different amount than the row stores.
    const providerAmount = positiveWholeProviderUnits(outstandingAmount);
    if (providerAmount === null || !isWholeKesAmount(providerAmount)) {
      return new Response(
        JSON.stringify({
          error:
            "M-Pesa requires a whole-KES outstanding balance; use card/Stripe for this invoice.",
          code: "WHOLE_KES_REQUIRED",
        }),
        {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }

    // Get M-Pesa credentials before reserving a payment attempt. Missing config
    // is a definite pre-provider failure and must not consume a durable slot.
    const callbackBaseUrl = resolveMpesaCallbackUrl(
      Deno.env.get("MPESA_CALLBACK_URL"),
      Deno.env.get("MPESA_WEBHOOK_SECRET"),
    );
    const providerConfig = resolveMpesaProviderConfig({
      consumerKey: Deno.env.get("MPESA_CONSUMER_KEY"),
      consumerSecret: Deno.env.get("MPESA_CONSUMER_SECRET"),
      passkey: Deno.env.get("MPESA_PASSKEY"),
      shortcode: Deno.env.get("MPESA_SHORTCODE"),
      callbackBaseUrl,
      environment: Deno.env.get("MPESA_ENVIRONMENT"),
    });

    if (!providerConfig.ok) {
      console.error(
        "[initiate-mpesa-payment] M-Pesa credentials or callback URL not configured correctly — failing closed",
      );
      return new Response(
        JSON.stringify({
          error: "M-Pesa payment provider is not configured.",
          code: "PROVIDER_NOT_CONFIGURED",
        }),
        {
          status: 503,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }
    const {
      consumerKey,
      consumerSecret,
      passkey,
      shortcode,
      callbackBaseUrl: configuredCallbackBaseUrl,
      environment,
    } = providerConfig.config;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Atomically insert a provider-neutral pending row BEFORE any Daraja call.
    // The per-tenant/invoice identifier lock serializes every mobile-money
    // provider; the durable pending row continues blocking after the lock is
    // released, including when a provider response is lost.
    const localReference = `mpesa-reservation:${crypto.randomUUID()}`;
    const reservation = await reserveSubscriptionCollection({
      lockStore: createSupabaseIdentifierLockStore(supabase),
      tenantId: userTenantId,
      invoiceId: invoice_id,
      amount: outstandingAmount,
      currency: "KES",
      paymentMethod: "mpesa",
      paymentReference: localReference,
      readPending: () =>
        supabase
          .from("subscription_payments")
          .select("id, payment_reference")
          .eq("tenant_id", userTenantId)
          .eq("invoice_id", invoice_id)
          .eq("status", "pending")
          .limit(1),
      readReservation: () =>
        supabase
          .from("subscription_payments")
          .select("id, payment_reference")
          .eq("tenant_id", userTenantId)
          .eq("invoice_id", invoice_id)
          .eq("payment_reference", localReference)
          .eq("status", "pending")
          .limit(2),
      insertPending: (row) =>
        supabase
          .from("subscription_payments")
          .insert(row)
          .select("id, payment_reference")
          .single(),
    });
    if (!reservation.allowed) {
      return new Response(
        JSON.stringify({
          error:
            "A payment for this invoice is already being processed. Reconcile it before retrying.",
          code: "PAYMENT_COOLDOWN",
        }),
        {
          status: 429,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }
    const reservedPayment = reservation.value;
    const reservationIdentity = {
      reservationId: reservedPayment.id,
      tenantId: userTenantId,
      invoiceId: invoice_id,
      localReference,
    };
    // Daraja preserves the configured callback URL. Carry the exact local
    // identity so a callback racing (or outliving) the database handoff can
    // repair the row without guessing across tenants or invoices.
    const callbackUrl = appendMpesaReservationHint(
      configuredCallbackBaseUrl,
      reservationIdentity,
    );

    // Format phone number (ensure 254XXXXXXXXX format)
    const formattedPhone = formatPhoneNumber(phone_number);

    const retireDefiniteFailure = async (context: string) => {
      const result = await supabase
        .from("subscription_payments")
        .update({ status: "failed", processed_at: new Date().toISOString() })
        .eq("id", reservedPayment.id)
        .eq("tenant_id", userTenantId)
        .eq("payment_reference", localReference)
        .eq("status", "pending")
        .select("id");
      requireExactSubscriptionReservationWrite(
        result,
        reservedPayment.id,
        context,
      );
    };

    // Close the settle-between-read-and-reserve window BEFORE any Daraja call.
    // invoice/status and the completed coverage above were read outside the
    // per-invoice lock, so a webhook settlement committing in between frees the
    // 'pending'-scoped slot and leaves `amount` stale — this reservation would
    // otherwise dispatch a second live STK push for money already collected.
    // The completed-payments filter MUST mirror the pre-read above so the two
    // sums are comparable.
    const revalidation = await revalidateReservedOutstanding({
      expectedOutstanding: outstandingAmount,
      isSupportedCurrency: isMpesaSupportedCurrency,
      readInvoice: () =>
        supabase
          .from("subscription_invoices")
          .select("total_amount, currency, status")
          .eq("id", invoice_id)
          .eq("tenant_id", userTenantId ?? "")
          .maybeSingle(),
      readCompletedPayments: () =>
        supabase
          .from("subscription_payments")
          .select("amount")
          .eq("invoice_id", invoice_id)
          .eq("status", "completed"),
    });
    if (revalidation.outcome !== "unchanged") {
      console.error(
        "[initiate-mpesa-payment] reservation revalidation aborted dispatch:",
        revalidation.outcome,
        revalidation.reason,
      );
      await retireDefiniteFailure(
        `M-Pesa reservation revalidation (${revalidation.outcome})`,
      );
      const failure = reservationRevalidationFailure(revalidation);
      return new Response(JSON.stringify(failure.body), {
        status: failure.status,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // Production mode - call Daraja API
    const baseUrl = environment === "production"
      ? "https://api.safaricom.co.ke"
      : "https://sandbox.safaricom.co.ke";

    // Step 1: Get access token
    const authString = btoa(`${consumerKey}:${consumerSecret}`);
    let tokenResponse: Response;
    try {
      tokenResponse = await fetch(
        `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
        {
          method: "GET",
          headers: {
            Authorization: `Basic ${authString}`,
          },
        },
      );
    } catch (error) {
      await retireDefiniteFailure("M-Pesa token request failed");
      throw error;
    }

    if (!tokenResponse.ok) {
      await retireDefiniteFailure("M-Pesa token request was rejected");
      throw new Error("Failed to get M-Pesa access token");
    }

    let tokenData: MpesaTokenResponse;
    try {
      tokenData = await tokenResponse.json();
    } catch (error) {
      await retireDefiniteFailure("M-Pesa token response was invalid");
      throw error;
    }
    const accessToken = tokenData.access_token;

    // Step 2: Generate timestamp and password
    const timestamp = getTimestamp();
    const password = btoa(`${shortcode}${passkey}${timestamp}`);

    // Step 3: Initiate STK Push
    const stkPushPayload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: providerAmount,
      PartyA: formattedPhone,
      PartyB: shortcode,
      PhoneNumber: formattedPhone,
      CallBackURL: callbackUrl,
      AccountReference: account_reference ||
        `INV-${invoice_id.substring(0, 8)}`,
      TransactionDesc: description || "School Fee Payment",
    };

    // A thrown fetch / unreadable response after dispatch is ambiguous: Daraja
    // may have accepted the prompt. Leave the reservation pending so a retry
    // cannot create a second live prompt.
    const stkResponse = await fetch(
      `${baseUrl}/mpesa/stkpush/v1/processrequest`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(stkPushPayload),
      },
    );

    const stkData: StkPushResponse = await stkResponse.json();

    if (stkData.ResponseCode !== "0") {
      await retireDefiniteFailure("M-Pesa STK request was rejected");
      throw new Error(stkData.ResponseDescription || "STK Push failed");
    }

    // Preserve both identities until the exact main-row handoff is confirmed.
    // If the compare-and-set remains indeterminate, a durable alias plus the
    // provider-carried callback hint lets webhook settlement repair it.
    const handoff = await persistMpesaReferenceHandoff({
      identity: reservationIdentity,
      checkoutRequestId: stkData.CheckoutRequestID,
      updateReservation: () =>
        supabase
          .from("subscription_payments")
          .update({ payment_reference: stkData.CheckoutRequestID })
          .eq("id", reservedPayment.id)
          .eq("tenant_id", userTenantId)
          .eq("invoice_id", invoice_id)
          .eq("payment_reference", localReference)
          .eq("status", "pending")
          .select("id"),
      readMappedReservation: () =>
        supabase
          .from("subscription_payments")
          .select(
            "id, tenant_id, invoice_id, payment_reference, status",
          )
          .eq("id", reservedPayment.id)
          .eq("tenant_id", userTenantId)
          .eq("invoice_id", invoice_id)
          .eq("payment_reference", stkData.CheckoutRequestID)
          .limit(2),
      insertAlias: (row) =>
        supabase
          .from("webhook_logs")
          .insert(row)
          .select("id, provider, event_id, payload")
          .single(),
      readAlias: () =>
        supabase
          .from("webhook_logs")
          .select("id, provider, event_id, payload")
          .eq("provider", MPESA_HANDOFF_ALIAS_PROVIDER)
          .eq("event_id", stkData.CheckoutRequestID)
          .limit(2),
    });
    if (handoff === "aliased") {
      console.warn(
        "M-Pesa reference handoff deferred to callback repair:",
        stkData.CheckoutRequestID,
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        checkout_request_id: stkData.CheckoutRequestID,
        merchant_request_id: stkData.MerchantRequestID,
        message: stkData.CustomerMessage,
      }),
      {
        status: 200,
        headers: { ...cors, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("M-Pesa payment error:", error);
    return new Response(
      JSON.stringify({
        error: "Payment initiation failed",
      }),
      {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
      },
    );
  }
});

function formatPhoneNumber(phone: string): string {
  // Remove all non-digits
  let cleaned = phone.replace(/\D/g, "");

  // Handle various formats
  if (cleaned.startsWith("0")) {
    cleaned = "254" + cleaned.substring(1);
  } else if (cleaned.startsWith("+")) {
    cleaned = cleaned.substring(1);
  } else if (!cleaned.startsWith("254")) {
    cleaned = "254" + cleaned;
  }

  return cleaned;
}

function getTimestamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}
