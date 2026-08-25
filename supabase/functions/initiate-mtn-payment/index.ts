// Edge Function: Initiate MTN Mobile Money Payment
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { createSupabaseIdentifierLockStore } from "../_shared/identifier-rate-limit.ts";
import { paymentPrecheckUnavailable } from "../_shared/payment-precheck.ts";
import {
  decimalMinorUnits,
  positiveWholeProviderUnits,
} from "../_shared/exact-money.ts";
import { hasSubscriptionCollectionRole } from "../_shared/subscription-payment-roles.ts";
import {
  requireExactSubscriptionReservationWrite,
  reserveSubscriptionCollection as productionReserveSubscriptionCollection,
} from "../_shared/subscription-collection-reservation.ts";
import { wholeUnitAmountRejection } from "../_shared/provider-whole-unit-amount.ts";
import { isMtnSupportedCurrency } from "./currency-guard.ts";
import {
  computeOutstandingBalance,
  reservationRevalidationFailure,
  revalidateReservedOutstanding,
} from "../initiate-mpesa-payment/outstanding-revalidation.ts";
import { isTerminalInvoiceStatus } from "../initiate-mpesa-payment/payable-status.ts";
import {
  MtnProviderRequestError,
  resolveMtnProviderConfig,
  sendMtnRequestToPay,
} from "./provider.ts";

interface MtnRequest {
  phone_number: string;
  invoice_id: string;
  reference?: string;
}

export interface MtnPaymentHandlerDependencies {
  getEnv: (name: string) => string | undefined;
  createSupabaseClient: typeof createClient;
  reserveSubscriptionCollection: typeof productionReserveSubscriptionCollection;
  fetcher: typeof fetch;
}

function mtnPaymentDependencies(
  overrides: unknown,
): MtnPaymentHandlerDependencies {
  const candidate = (
    typeof overrides === "object" && overrides !== null ? overrides : {}
  ) as Partial<MtnPaymentHandlerDependencies>;
  return {
    getEnv: candidate.getEnv ?? ((name) => Deno.env.get(name)),
    createSupabaseClient: candidate.createSupabaseClient ?? createClient,
    reserveSubscriptionCollection: candidate.reserveSubscriptionCollection ??
      productionReserveSubscriptionCollection,
    fetcher: candidate.fetcher ?? fetch,
  };
}

// INV-VERIFY-001: keep the live handler import-safe and its external effects
// injectable. A source-text assertion can see a whole-unit guard while a
// hard-disabled rejection condition still dispatches; the behavioral
// suite must invoke this exact handler and observe reservation/provider calls.
// Its whole-unit success control also preserves the legitimate path
// (INV-SEC-003). `serve` supplies connection info as argument two in production,
// so resolve only the dependency-shaped fields and default every other value.
export const handleInitiateMtnPayment = async (
  req: Request,
  dependencyOverrides: unknown = {},
): Promise<Response> => {
  const dependencies = mtnPaymentDependencies(dependencyOverrides);
  // Keep the provider call expressed through the canonical `fetch` boundary:
  // the injected value is observable in handler tests, while the existing
  // ordering test can still enumerate reservation -> revalidation -> dispatch.
  const fetch = dependencies.fetcher;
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
    const supabaseUrlAuth = dependencies.getEnv("SUPABASE_URL")!;
    const supabaseKeyAuth = dependencies.getEnv("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseClient = dependencies.createSupabaseClient(
      supabaseUrlAuth,
      supabaseKeyAuth,
    );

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

    // Get user's tenant_id from profile. Supabase SELECTs resolve with
    // `{ error }`; an outage is not evidence that the caller has no tenant.
    const { data: userProfile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return paymentPrecheckUnavailable(
        corsHeaders(req.headers.get("origin")),
      );
    }
    if (!userProfile?.tenant_id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const userTenantId = userProfile.tenant_id;

    // Fail-closed role gate (mirrors initiate-mpesa-payment / initiate-airtel-
    // payment). The service_role key bypasses RLS and there is no NestJS guard,
    // so without this ANY authenticated tenant member (student/parent) could
    // trigger a billable MTN request-to-pay push against an invoice. This fn
    // services owner-subscription billing → finance tiers only.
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
      return paymentPrecheckUnavailable(
        corsHeaders(req.headers.get("origin")),
      );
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

    const body: MtnRequest = await req.json();
    // A client-supplied `amount` is deliberately ignored — derived below.
    const { phone_number, invoice_id, reference } = body;

    if (!phone_number || !invoice_id) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Derive the amount from the tenant-scoped invoice — never trust the
    // client-supplied amount (a tenant could otherwise mark a subscription
    // invoice paid for any smaller amount), and reject cross-tenant ids (404).
    const { data: invoice, error: invoiceError } = await supabaseClient
      .from("subscription_invoices")
      .select("total_amount, currency, status")
      .eq("id", invoice_id)
      .eq("tenant_id", userTenantId ?? "")
      .maybeSingle();
    // A failed invoice SELECT must be retried; it must not masquerade as a
    // successful empty result and fabricate an "Invoice not found" response.
    if (invoiceError) {
      return paymentPrecheckUnavailable(
        corsHeaders(req.headers.get("origin")),
      );
    }
    if (!invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    // Reject terminal (already-settled / voided) invoices BEFORE the double-tap
    // cooldown. Once an invoice is 'paid'/'cancelled'/'void' no pending row
    // exists, so the 2-minute window below would wave a re-charge through and
    // collect money against a settled invoice with nothing to reconcile it —
    // the same re-charge bug fixed in initiate-mpesa-payment / stripe. Mirrors
    // that 409 INVOICE_NOT_PAYABLE guard. 'partial'/'draft'/'sent' stay payable.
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
    // Charge the OUTSTANDING balance, never the full face value. A 'partial'
    // invoice already has completed payments against it (subscription_invoices
    // has no amount_paid column, so aggregate completed subscription_payments) —
    // charging total_amount here would over-collect the already-paid portion.
    const { data: priorPaid, error: priorPaidError } = await supabaseClient
      .from("subscription_payments")
      .select("amount")
      .eq("invoice_id", invoice_id)
      .eq("status", "completed");
    // FAIL CLOSED: a failed select resolves as {data:null,error} (no throw);
    // trusting null would set alreadyPaid=0 and re-charge the FULL total_amount
    // on a partial invoice. If prior payments cannot be read, refuse the charge.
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
    const outstandingAmount = computeOutstandingBalance(
      invoice.total_amount,
      priorPaid,
    );
    if (outstandingAmount === null) {
      return paymentPrecheckUnavailable(
        corsHeaders(req.headers.get("origin")),
      );
    }
    const outstandingMinor = decimalMinorUnits(outstandingAmount);
    if (outstandingMinor === null) {
      return paymentPrecheckUnavailable(
        corsHeaders(req.headers.get("origin")),
      );
    }
    if (outstandingMinor <= 0n) {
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

    // Fail-closed on currency mismatch. MTN MoMo Uganda only settles in UGX and
    // there is no FX-conversion service wired in here. The invoice.currency
    // schema-defaults to 'USD', so charging the invoice's numeric amount as UGX
    // would collect ~1/100th of a USD invoice — and because mtn-webhook
    // reconciles by numeric amount only, the USD invoice would still be marked
    // paid. Reject anything that isn't already UGX and route it to card/Stripe.
    if (!isMtnSupportedCurrency(invoice.currency)) {
      return new Response(
        JSON.stringify({
          error:
            "MTN Mobile Money only supports UGX-denominated invoices; use card/Stripe for this invoice.",
          code: "CURRENCY_NOT_SUPPORTED",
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

    // INV-MONEY-004: MTN Collections settles a whole-unit UGX `amount` (UGX has
    // no minor unit at all), and that provider rule constrains the PROVIDER
    // amount only — never the invoice debt. The rounding that used to wrap this
    // value re-denominated the ledger: a UGX 100.49 outstanding balance
    // prompted (and reserved) 100, a 100.50 balance prompted 101. Both are
    // amounts no subscription_invoices row ever stated, and mtn-webhook
    // reconciles by numeric amount, so the wrong figure settled the invoice.
    // Reject a fractional balance until an explicit rounding adjustment exists;
    // never settle a different amount than the row stores. Mirrors
    // initiate-mpesa-payment/whole-kes.ts.
    const providerAmount = positiveWholeProviderUnits(outstandingAmount);
    const wholeUnitRejection = wholeUnitAmountRejection(
      providerAmount,
      "UGX",
      "MTN Mobile Money",
    );
    if (wholeUnitRejection) {
      return new Response(JSON.stringify(wholeUnitRejection), {
        status: 400,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const providerConfig = resolveMtnProviderConfig({
      MTN_SUBSCRIPTION_KEY: dependencies.getEnv("MTN_SUBSCRIPTION_KEY"),
      MTN_API_USER: dependencies.getEnv("MTN_API_USER"),
      MTN_API_KEY: dependencies.getEnv("MTN_API_KEY"),
      MTN_CALLBACK_URL: dependencies.getEnv("MTN_CALLBACK_URL"),
      MTN_ENVIRONMENT: dependencies.getEnv("MTN_ENVIRONMENT"),
    });

    const supabaseUrl = dependencies.getEnv("SUPABASE_URL")!;
    const supabaseServiceKey = dependencies.getEnv(
      "SUPABASE_SERVICE_ROLE_KEY",
    )!;
    const supabase = dependencies.createSupabaseClient(
      supabaseUrl,
      supabaseServiceKey,
    );

    const formattedPhone = formatMtnPhone(phone_number);

    if (!providerConfig) {
      // Fail-closed when the provider is not configured. Never fabricate a
      // success or insert a fabricated payment row.
      console.error(
        "[initiate-mtn-payment] MTN credentials not configured — failing closed",
      );
      return new Response(
        JSON.stringify({
          error: "MTN Mobile Money payment provider is not configured.",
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

    // MTN accepts this caller-generated X-Reference-Id, so persist it before
    // dispatch. The lock/pending-row pair is provider-neutral across all mobile
    // money initiators for the tenant invoice.
    const externalId = crypto.randomUUID();
    const reservation = await dependencies.reserveSubscriptionCollection({
      lockStore: createSupabaseIdentifierLockStore(supabase),
      tenantId: userTenantId,
      invoiceId: invoice_id,
      amount: outstandingAmount,
      currency: "UGX",
      paymentMethod: "mtn_mobile_money",
      paymentReference: externalId,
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
          .eq("payment_reference", externalId)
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
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const reservedPayment = reservation.value;
    const retireDefiniteFailure = async (context: string) => {
      const result = await supabase
        .from("subscription_payments")
        .update({ status: "failed", processed_at: new Date().toISOString() })
        .eq("id", reservedPayment.id)
        .eq("tenant_id", userTenantId)
        .eq("payment_reference", externalId)
        .eq("status", "pending")
        .select("id");
      requireExactSubscriptionReservationWrite(
        result,
        reservedPayment.id,
        context,
      );
    };

    // INV-TENANCY-007: idempotency_keys.key is globally unique across tenants
    // and across the fee/subscription ledgers. Persist the callback provenance
    // before dispatch so mtn-webhook resolves exactly this tenant/table/id
    // rather than searching every tenant by an unconstrained reference.
    const correlationKey = `provider-correlation:mtn:${externalId}`;
    const { error: correlationError } = await supabase
      .from("idempotency_keys")
      .insert({
        key: correlationKey,
        tenant_id: userTenantId,
        method: "CALLBACK",
        path: "/payment-provider/mtn/callback",
        response: {
          __providerCorrelation: true,
          provider: "mtn",
          tenantId: userTenantId,
          paymentTable: "subscription_payments",
          paymentId: reservedPayment.id,
        },
        expires_at: new Date(
          Date.now() + 90 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      });
    if (correlationError) {
      await retireDefiniteFailure("MTN callback correlation reservation failed");
      return new Response(
        JSON.stringify({
          error: "Could not reserve callback correlation; no payment was sent",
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

    // Close the settle-between-read-and-reserve window BEFORE the request-to-pay.
    // invoice/status and the completed coverage above were read outside the
    // per-invoice lock, so a webhook settlement committing in between frees the
    // 'pending'-scoped slot and leaves `amount` stale — this reservation would
    // otherwise dispatch a second live prompt for money already collected. The
    // completed-payments filter MUST mirror the pre-read above so the two sums
    // are comparable.
    const revalidation = await revalidateReservedOutstanding({
      expectedOutstanding: outstandingAmount,
      isSupportedCurrency: isMtnSupportedCurrency,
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
          .eq("tenant_id", userTenantId)
          .eq("invoice_id", invoice_id)
          .eq("status", "completed"),
    });
    if (revalidation.outcome !== "unchanged") {
      console.error(
        "[initiate-mtn-payment] reservation revalidation aborted dispatch:",
        revalidation.outcome,
        revalidation.reason,
      );
      await retireDefiniteFailure(
        `MTN reservation revalidation (${revalidation.outcome})`,
      );
      const failure = reservationRevalidationFailure(revalidation);
      return new Response(JSON.stringify(failure.body), {
        status: failure.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    let response: Response;
    try {
      response = await sendMtnRequestToPay(fetch, providerConfig, {
        externalId,
        amount: providerAmount!,
        phoneNumber: formattedPhone,
        payerMessage: reference || "School Fee Payment",
        payeeNote: `Invoice ${invoice_id.substring(0, 8)}`,
      });
    } catch (error) {
      if (
        !(error instanceof MtnProviderRequestError) ||
        !error.collectionMayExist
      ) {
        await retireDefiniteFailure("MTN pre-collection request failed");
      }
      // A lost request-to-pay response is ambiguous. Its stable externalId row
      // stays pending and prevents a duplicate prompt until reconciled.
      throw error;
    }

    if (!response.ok && response.status !== 202) {
      await retireDefiniteFailure("MTN request-to-pay was rejected");
      let errorData = `HTTP ${response.status}`;
      try {
        errorData = await response.text();
      } catch {
        // The reservation is already retired. A broken diagnostic body must
        // not turn a definite provider rejection into a stranded live slot.
      }
      throw new Error(`MTN API error: ${errorData}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        transaction_id: externalId,
        message: "Payment request sent to phone",
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("MTN payment error:", error);
    return new Response(
      JSON.stringify({
        error: "Payment initiation failed",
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
};

if (import.meta.main) {
  serve(handleInitiateMtnPayment);
}

function formatMtnPhone(phone: string): string {
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "256" + cleaned.substring(1); // Uganda code
  } else if (!cleaned.startsWith("256")) {
    cleaned = "256" + cleaned;
  }
  return cleaned;
}
