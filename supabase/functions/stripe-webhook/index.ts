// Edge Function: Stripe Webhook Handler
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";
import { missingSettlementContract } from "../_shared/missing-database-contract.ts";
import {
  type MobileMoneySettlementClient,
  settleMobileMoneyFeePayment,
} from "../_shared/mobile-money-settlement.ts";
import { stripeAmountToDecimal } from "../_shared/stripe-amount.ts";
import {
  activeStripeChargeRefundSnapshot,
  applyStripeFinancialRpc,
  processStripeFinancialLifecycleEvent,
  resolveStripeFinancialTarget,
  type StripeLifecycleGateway,
} from "./stripe-financial-lifecycle.ts";
import { resolveStripeWebhookLogTenant } from "./dedup-tenant.ts";
import {
  StripeWebhookVerificationError,
  verifyStripeWebhookEvent,
} from "./tenant-signing-secret.ts";

// CORS configuration - allowed origins
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://brightpath.app",
  "https://schoolhub.africa",
];
const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.includes(origin)
    ? origin
    : allowedOrigins[0],
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, stripe-signature",
});

// A reconciled student-fee `payments` row. amount/invoice_id/tenant_id come from
// the row created at initiation — NEVER from client-supplied PaymentIntent
// metadata, so a forged invoice_id cannot be credited.
export type FeeRow = {
  id: string;
  tenant_id: string | null;
  amount: number | string | null;
  invoice_id: string | null;
};

type FeeSettlementRow = FeeRow & {
  status: string;
  metadata: Record<string, unknown> | null;
};

// deno-lint-ignore no-explicit-any
export type SubscriptionRefundDb = { from(table: string): any; rpc: any };
export type SubscriptionSettlementDb =
  & SubscriptionRefundDb
  & MobileMoneySettlementClient;

/**
 * Reconcile payment status and invoice coverage in one PostgreSQL transaction.
 * The RPC locks the tenant invoice shared with reservation/refund paths, claims
 * the source payment once, and derives paid/partial from completed Decimal rows.
 */
export async function reconcileStripeSubscriptionPayment(
  db: SubscriptionSettlementDb,
  paymentRef: string,
  fromStatus: string,
  status: string,
): Promise<boolean> {
  const { data, error } = await db.rpc(
    "reconcile_stripe_subscription_payment",
    {
      p_payment_reference: paymentRef,
      p_from_status: fromStatus,
      p_status: status,
    },
  );
  if (error) {
    // A settlement RPC this database does not have fails identically for every
    // delivery and every tenant, so a retry can never clear it. Keep the same
    // fail-closed 5xx (Stripe must not be told a captured payment was
    // reconciled), but say WHICH contract is missing (INV-CONTRACT-008).
    throw missingSettlementContract(
      error,
      "reconcile_stripe_subscription_payment",
      `payment ${paymentRef}`,
    ) ??
      new Error(
        `atomic subscription settlement failed for ${paymentRef}: ${
          (error as { message?: string }).message ?? String(error)
        }`,
      );
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(
      `atomic subscription settlement returned no state for ${paymentRef}`,
    );
  }
  return (data as { applied?: unknown }).applied === true;
}

function checkedStripeInteger(value: unknown, context: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${context} must be a non-negative Stripe integer`);
  }
  return value;
}

/** Apply a cumulative subscription refund through the atomic effect subledger. */
export async function applySubscriptionRefund(
  db: SubscriptionRefundDb,
  intentId: string,
  eventId: string,
  charge: {
    amount_refunded?: number | null;
    amount_captured?: number | null;
    amount?: number | null;
    currency?: string | null;
  },
): Promise<void> {
  const target = await resolveStripeFinancialTarget(db, intentId);
  if (!target || target.domain !== "subscription") return;
  const currency = String(charge.currency ?? "").toLowerCase();
  if (!/^[a-z]{3}$/.test(currency)) {
    throw new Error(`Stripe subscription refund ${intentId} has no currency`);
  }
  const localCurrency = String(target.currency ?? "USD").toLowerCase();
  if (currency !== localCurrency) {
    throw new Error(
      `Stripe ${currency.toUpperCase()} refund cannot change ${localCurrency.toUpperCase()} subscription ledgers`,
    );
  }
  const originalMinor = checkedStripeInteger(
    charge.amount_captured ?? charge.amount,
    `Stripe subscription capture ${intentId}`,
  );
  const refundedMinor = checkedStripeInteger(
    charge.amount_refunded ?? 0,
    `Stripe subscription refund ${intentId}`,
  );
  await applyStripeFinancialRpc(db, {
    target,
    eventId,
    effectType: "refund",
    effectId: "charge_refunds",
    originalAmount: stripeAmountToDecimal(originalMinor, currency),
    refundedAmount: stripeAmountToDecimal(refundedMinor, currency),
    disputeAmount: null,
    providerStatus: "succeeded",
  });
}

// Minimal surface of the supabase client used by creditFeeInvoice — lets the
// regression test drive it with a fake that records the rpc call.
export interface InvoiceRpcClient {
  rpc(
    fn: string,
    args: { p_invoice_id: string; p_tenant_id: string; p_amount: number },
  ): PromiseLike<unknown>;
}

// Atomically credit (or, with sign=-1 on refund, debit) the linked invoice's
// amount_paid via the credit_invoice_amount_paid RPC — the SAME atomic path the
// mtn/airtel webhooks use and consistent with creditInvoice() semantics. The
// RPC increments amount_paid by the ACTUAL captured amount and recomputes
// status (paid / partially_paid) + balance, so partial / payment-plan
// installments do not wrongly close the invoice, and collected revenue (which
// finance reporting sums from amount_paid) stays correct. Returns whether the
// RPC was invoked, so callers/tests can assert the no-op guards.
//
// Idempotency is the CALLER's responsibility: this runs only when the fee row
// actually transitioned (reconcileFeePayment matched > 0 rows guarded by the
// source status), so a replayed event matched 0 rows and never re-credits.
//
// `overrideAmount` lets the caller credit/debit a portion of the captured
// amount instead of the full `row.amount` — used by the partial-refund path,
// which reverses only `charge.amount_refunded`'s new delta. When omitted the
// full stored `row.amount` is used (the success path and full-refund default).
export async function creditFeeInvoice(
  client: InvoiceRpcClient,
  row: FeeRow,
  sign: 1 | -1 = 1,
  overrideAmount?: number,
): Promise<boolean> {
  if (!row.invoice_id || !row.tenant_id) return false;
  const amount = overrideAmount ?? Number(row.amount ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) return false;
  // supabase-js .rpc RESOLVES (does NOT throw) on a DB error — the returned
  // { error } must be inspected. Leaving it unchecked let a transient credit
  // failure pass for success: the payment stayed 'completed' while the invoice
  // was never credited, the idempotency gate then suppressed the retry, and the
  // stale-payment cron (scans status='pending') never reconciled it. Throw on a
  // failed credit so the CALLER reverts the committed status flip and returns
  // 5xx for the provider to retry cleanly.
  const result = await client.rpc("credit_invoice_amount_paid", {
    p_invoice_id: row.invoice_id,
    p_tenant_id: row.tenant_id,
    p_amount: sign * amount,
  });
  const rpcError = (result as { error?: unknown } | null | undefined)?.error;
  if (rpcError) {
    throw new Error(
      `credit_invoice_amount_paid failed for invoice ${row.invoice_id}: ${
        rpcError instanceof Error ? rpcError.message : String(rpcError)
      }`,
    );
  }
  return true;
}

export type StripeFeeSettlementDb =
  & SubscriptionSettlementDb
  & InvoiceRpcClient;

/**
 * Compare-and-set a student-fee payment from the expected source status.
 * Returning the matched row lets callers reserve invoice side effects for the
 * single delivery that won the transition.
 */
export async function reconcileFeePayment(
  db: StripeFeeSettlementDb,
  paymentRef: string,
  fromStatus: string,
  data: Record<string, unknown>,
): Promise<FeeRow[]> {
  const { data: rows, error } = await db
    .from("payments")
    .update(data)
    .eq("payment_reference", paymentRef)
    .eq("status", fromStatus)
    .select("id, tenant_id, amount, invoice_id");
  if (error) {
    throw new Error(
      `payments status flip failed for ${paymentRef}: ${
        (error as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  return (rows ?? []) as FeeRow[];
}

/**
 * Tell an already-settled fee row from a genuinely absent one. Supabase reads
 * resolve database failures in `{ error }`; failing closed here prevents an
 * outage from cross-wiring a fee PaymentIntent into subscription settlement.
 */
export async function feePaymentExists(
  db: StripeFeeSettlementDb,
  paymentRef: string,
): Promise<boolean> {
  return !!(await readFeePayment(db, paymentRef));
}

async function readFeePayment(
  db: StripeFeeSettlementDb,
  paymentRef: string,
): Promise<FeeSettlementRow | null> {
  const { data: row, error } = await db
    .from("payments")
    .select("id, tenant_id, amount, invoice_id, status, metadata")
    .eq("payment_reference", paymentRef)
    .maybeSingle();
  if (error) {
    throw new Error(
      `fee payment lookup failed for ${paymentRef}: ${
        (error as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  return row as FeeSettlementRow | null;
}

export type StripeSucceededSettlement =
  | "fee-settled"
  | "fee-already-settled"
  | "subscription-settled"
  | "payment-not-found";

export class StripeFeeInvoiceCreditError extends Error {
  constructor(paymentRef: string, detail?: string) {
    super(
      `invoice credit failed for fee payment ${paymentRef}${
        detail ? `: ${detail}` : ""
      }`,
    );
    this.name = "StripeFeeInvoiceCreditError";
  }
}

/**
 * Settle one successful Stripe PaymentIntent across the two independent
 * payment domains that share this webhook. Fee completion, terminal-invoice
 * handling, invoice credit, and allocation happen in one database transaction.
 * Stripe can emit payment_failed while a PaymentIntent remains retryable, so a
 * later success of that same intent first re-arms `failed` to `pending`.
 */
export async function settleStripeSucceededPayment(
  db: StripeFeeSettlementDb,
  paymentRef: string,
  eventId: string,
): Promise<StripeSucceededSettlement> {
  const feeRow = await readFeePayment(db, paymentRef);
  if (feeRow && (feeRow.status === "pending" || feeRow.status === "failed")) {
    if (!feeRow.tenant_id) {
      throw new StripeFeeInvoiceCreditError(paymentRef, "tenant is missing");
    }
    if (feeRow.status === "failed") {
      const { error } = await db
        .from("payments")
        .update({ status: "pending" })
        .eq("id", feeRow.id)
        .eq("tenant_id", feeRow.tenant_id)
        .eq("status", "failed")
        .select("id");
      if (error) {
        throw new StripeFeeInvoiceCreditError(
          paymentRef,
          (error as { message?: string }).message ?? "retry re-arm failed",
        );
      }
    }

    const priorMetadata = feeRow.metadata && !Array.isArray(feeRow.metadata)
      ? feeRow.metadata
      : {};
    const settlement = await settleMobileMoneyFeePayment(db, {
      paymentId: feeRow.id,
      tenantId: feeRow.tenant_id,
      metadata: { ...priorMetadata, stripe_event_id: eventId },
      processedAt: new Date().toISOString(),
    });
    if (settlement.state === "retryable-error") {
      const detail = settlement.error instanceof Error
        ? settlement.error.message
        : typeof settlement.error === "object" && settlement.error !== null &&
            "message" in settlement.error
        ? String(settlement.error.message)
        : String(settlement.error);
      throw new StripeFeeInvoiceCreditError(paymentRef, detail);
    }
    if (settlement.state === "settled") return "fee-settled";

    // An unchanged result normally means a concurrent delivery won. Confirm
    // that it reached a terminal state; otherwise return 5xx so Stripe retries
    // instead of acknowledging a success that raced back to pending/failed.
    const latestFeeRow = await readFeePayment(db, paymentRef);
    if (!latestFeeRow) {
      throw new StripeFeeInvoiceCreditError(
        paymentRef,
        "payment disappeared during settlement",
      );
    }
    if (
      latestFeeRow.status === "pending" || latestFeeRow.status === "failed"
    ) {
      throw new StripeFeeInvoiceCreditError(
        paymentRef,
        `settlement left payment ${latestFeeRow.status}`,
      );
    }
    return "fee-already-settled";
  }

  if (feeRow) return "fee-already-settled";

  let settledSubscription = await reconcileStripeSubscriptionPayment(
    db,
    paymentRef,
    "pending",
    "completed",
  );
  if (!settledSubscription) {
    settledSubscription = await reconcileStripeSubscriptionPayment(
      db,
      paymentRef,
      "failed",
      "completed",
    );
  }
  return settledSubscription ? "subscription-settled" : "payment-not-found";
}

export type FeeRefundDb = SubscriptionRefundDb & InvoiceRpcClient;

export type StripeRefundTarget =
  | "fee"
  | "subscription"
  | "already-refunded"
  | "deferred"
  | "not-found";

export function classifyStripeRefundTarget(
  feeStatus: string | null | undefined,
  subscriptionStatus: string | null | undefined,
): StripeRefundTarget {
  if (feeStatus === "completed") return "fee";
  if (feeStatus === "refunded") return "already-refunded";
  if (feeStatus !== undefined) return "deferred";
  if (subscriptionStatus === "completed") return "subscription";
  if (subscriptionStatus === "refund_required") return "subscription";
  if (subscriptionStatus === "refunded") return "already-refunded";
  if (subscriptionStatus !== undefined) return "deferred";
  return "not-found";
}

export async function resolveStripeRefundTarget(
  db: SubscriptionRefundDb,
  intentId: string,
): Promise<StripeRefundTarget> {
  const { data: feeRow, error: feeError } = await db
    .from("payments")
    .select("status")
    .eq("payment_reference", intentId)
    .maybeSingle();
  if (feeError) {
    throw new Error(
      `fee refund status lookup failed for ${intentId}: ${
        (feeError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  if (feeRow) {
    return classifyStripeRefundTarget(
      typeof feeRow.status === "string" ? feeRow.status : null,
      undefined,
    );
  }

  const { data: subscriptionRow, error: subscriptionError } = await db
    .from("subscription_payments")
    .select("status")
    .eq("payment_reference", intentId)
    .maybeSingle();
  if (subscriptionError) {
    throw new Error(
      `subscription refund status lookup failed for ${intentId}: ${
        (subscriptionError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  return classifyStripeRefundTarget(
    undefined,
    subscriptionRow
      ? typeof subscriptionRow.status === "string"
        ? subscriptionRow.status
        : null
      : undefined,
  );
}

/**
 * Book Stripe's authoritative active-refund total for a student-fee payment.
 *
 * The PostgreSQL RPC locks the payment, computes the change from its durable
 * effect subledger, and updates the payment plus invoice in one transaction.
 * Duplicate deliveries therefore converge to delta zero; isolate loss can
 * commit both ledger rows or neither, never just the first one.
 */
export async function applyFeeRefund(
  db: FeeRefundDb,
  intentId: string,
  eventId: string,
  charge: {
    amount_refunded?: number | null;
    currency?: string | null;
    authoritative_refunded_amount?: string | null;
  },
): Promise<boolean> {
  const target = await resolveStripeFinancialTarget(db, intentId);
  if (!target || target.domain !== "fee") return false;
  const currency = charge.currency ?? "";
  const localCurrency = (target.currency ?? "KES").toLowerCase();
  if (localCurrency !== currency.toLowerCase()) {
    throw new Error(
      `Stripe ${currency.toUpperCase()} refund cannot change ${localCurrency.toUpperCase()} fee ledgers`,
    );
  }
  const amount = Number(charge.amount_refunded ?? 0);
  await applyStripeFinancialRpc(db, {
    target,
    eventId,
    effectType: "refund",
    effectId: "charge_refunds",
    originalAmount: String(target.amount),
    refundedAmount: charge.authoritative_refunded_amount ??
      stripeAmountToDecimal(amount, currency),
    disputeAmount: null,
    providerStatus: "succeeded",
  });
  return true;
}

export const handleStripeWebhook = async (req: Request): Promise<Response> => {
  const origin = req.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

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
    const lifecycleGateway: StripeLifecycleGateway = {
      async listChargeRefunds(chargeId, startingAfter) {
        const page = await stripe.refunds.list({
          charge: chargeId,
          limit: 100,
          ...(startingAfter ? { starting_after: startingAfter } : {}),
        });
        return { data: page.data, hasMore: page.has_more };
      },
      async retrieveCharge(chargeId) {
        return await stripe.charges.retrieve(chargeId);
      },
    };

    const signature = req.headers.get("stripe-signature");
    const body = await req.text();

    if (!signature) {
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    let event: Stripe.Event;
    try {
      ({ event } = await verifyStripeWebhookEvent({
        db: supabase,
        body,
        signature,
        platformSecret: webhookSecret,
        encryptionKey: Deno.env.get("ENCRYPTION_KEY"),
        verify: (payload, header, secret) =>
          stripe.webhooks.constructEventAsync(payload, header, secret),
      }));
    } catch (error) {
      const status = error instanceof StripeWebhookVerificationError
        ? error.status
        : 503;
      console.error(
        "Webhook signature verification failed:",
        error instanceof Error ? error.message : String(error),
      );
      return new Response(
        JSON.stringify({
          error: status === 400
            ? "Invalid signature"
            : "Webhook verification unavailable",
        }),
        {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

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

    // ------------------------------------------------------------------------
    // Idempotency gate (mirrors the mpesa-webhook pattern): persist the Stripe
    // event.id to webhook_logs.(provider,event_id) — a UNIQUE key. Stripe
    // guarantees at-least-once delivery, so a re-delivered event would otherwise
    // re-run settlement. The dedup row is now recorded AFTER settlement (invoice
    // credit) confirms — see the recordDedupMarker() call below the switch:
    // writing it up-front left a marker that, on a transient credit failure
    // returning 5xx, permanently suppressed Stripe's retry (money captured,
    // invoice never credited). Idempotency across the window before the marker
    // is written is guaranteed instead by the status-guarded fee/subscription
    // UPDATEs (a replay matches 0 rows) plus the refund path's cumulative
    // refunded_amount delta tracking (a replay computes delta 0). Resolve the
    // tenant up-front from the linked payment row so the marker is tenant-scoped.
    // ------------------------------------------------------------------------
    const eventObject = event.data.object as Record<string, unknown>;
    // The settlement key is the PaymentIntent id (it is what `payment_reference`
    // stores). For charge.* events the object id is the charge id, so prefer
    // its `payment_intent` field; for payment_intent.* events use the object id
    // directly. This MUST match the per-event reconcile key below so the dedup
    // row is resolved against the same payment row the settlement touches.
    const settleRef = (typeof eventObject.payment_intent === "string"
      ? eventObject.payment_intent
      : undefined) ??
      (typeof eventObject.id === "string" ? eventObject.id : undefined);

    // This resolution is part of the durable dedup/audit write, not a
    // best-effort decoration. A failed SELECT must abort before any financial
    // effect; otherwise the effect can commit without its marker and the
    // handler still acknowledges Stripe with 200.
    const logTenantId = settleRef
      ? await resolveStripeWebhookLogTenant(supabase, settleRef)
      : null;

    if (!logTenantId) {
      console.warn(
        `[Stripe Webhook] Cannot resolve tenant for event ${event.id} (ref: ${
          settleRef ?? "(none)"
        }) — no dedup marker will be recorded`,
      );
    }

    // Record the settled/dedup marker for this event. Called ONLY AFTER the
    // switch below has settled + credited without error, so a 5xx returned on a
    // credit failure never leaves a marker that suppresses Stripe's retry.
    // Returns a Response to short-circuit with (a 200 duplicate on the unique
    // 23505 violation from a genuine replay, or a 500 on any other insert
    // failure) or null to continue to the success response.
    const recordDedupMarker = async (): Promise<Response | null> => {
      if (!logTenantId) {
        return null;
      }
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
      if (!dedupError) {
        return null;
      }
      if (dedupError.code === "23505") {
        // Unique violation -> this event.id was already fully settled on an
        // earlier delivery; the re-run of the switch above was an idempotent
        // no-op (status guards / atomic financial-effect targets). Acknowledge
        // as a duplicate.
        console.warn(
          `[Stripe Webhook] Duplicate event ${event.id} — already processed`,
        );
        return new Response(
          JSON.stringify({ received: true, duplicate: true }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      // Any other insert error means the marker could not be recorded. Fail so
      // Stripe retries; the retry re-settles as a no-op then re-attempts this.
      console.error(
        `[Stripe Webhook] Dedup marker insert failed for ${event.id}:`,
        dedupError,
      );
      return new Response(
        JSON.stringify({ error: "Webhook processing failed" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    };

    // Handle the event. Every fee-path UPDATE is scoped to its expected source
    // state so settlement is idempotent + monotonic:
    //   pending   -> completed   (succeeded)
    //   failed    -> completed   (same PaymentIntent succeeds after retry)
    //   pending   -> failed      (payment_failed)
    //   completed -> completed   (PARTIAL charge.refunded — row stays completed
    //                             so a later partial refund still matches)
    //   completed -> refunded    (FULL charge.refunded — terminal)
    // A refund can therefore never resurrect a payment to completed, and a
    // re-delivered succeeded after a refund matches 0 rows (no longer pending).
    // The webhook_logs dedup marker is written AFTER this switch settles. Fee
    // refunds/disputes additionally use a durable effect target inside their
    // atomic RPC, so a retry before the marker converges without double-booking.
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        try {
          await settleStripeSucceededPayment(
            supabase,
            paymentIntent.id,
            event.id,
          );
        } catch (error) {
          if (error instanceof StripeFeeInvoiceCreditError) {
            return new Response(
              JSON.stringify({ error: "Invoice credit failed" }),
              {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              },
            );
          }
          throw error;
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        const feeRows = await reconcileFeePayment(
          supabase,
          paymentIntent.id,
          "pending",
          {
            status: "failed",
            metadata: {
              stripe_event_id: event.id,
              failure_message: paymentIntent.last_payment_error?.message,
            },
          },
        );
        if (
          feeRows.length === 0 &&
          !(await feePaymentExists(supabase, paymentIntent.id))
        ) {
          await reconcileStripeSubscriptionPayment(
            supabase,
            paymentIntent.id,
            "pending",
            "failed",
          );
        }
        break;
      }

      case "payment_intent.canceled": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const cancellation = {
          status: "cancelled",
          metadata: {
            stripe_event_id: event.id,
            cancellation_reason: paymentIntent.cancellation_reason,
          },
        };
        let feeRows = await reconcileFeePayment(
          supabase,
          paymentIntent.id,
          "pending",
          cancellation,
        );
        if (feeRows.length === 0) {
          feeRows = await reconcileFeePayment(
            supabase,
            paymentIntent.id,
            "failed",
            cancellation,
          );
        }
        if (
          feeRows.length === 0 &&
          !(await feePaymentExists(supabase, paymentIntent.id))
        ) {
          const pendingCancelled = await reconcileStripeSubscriptionPayment(
            supabase,
            paymentIntent.id,
            "pending",
            "cancelled",
          );
          if (!pendingCancelled) {
            await reconcileStripeSubscriptionPayment(
              supabase,
              paymentIntent.id,
              "failed",
              "cancelled",
            );
          }
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const intentId = typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : "";
        const refundTarget = await resolveStripeRefundTarget(
          supabase,
          intentId,
        );
        if (refundTarget === "deferred") {
          throw new Error(
            `Stripe refund arrived before local success settlement for ${intentId}`,
          );
        }
        if (refundTarget === "not-found") {
          throw new Error(
            `Stripe refund has no local financial target for ${intentId}`,
          );
        }
        // The event's cumulative snapshot can be stale when Stripe delivers
        // partial refunds and a later failure out of order. Re-read the current
        // refund objects and derive one authoritative active total. A Stripe API
        // failure throws, so the webhook never acknowledges a stale ledger.
        const activeRefund = refundTarget === "fee" ||
            refundTarget === "subscription"
          ? await activeStripeChargeRefundSnapshot(
            lifecycleGateway,
            charge.id,
            charge.currency,
          )
          : null;
        if (refundTarget === "fee") {
          await applyFeeRefund(supabase, intentId, event.id, {
            amount_refunded: charge.amount_refunded,
            currency: charge.currency,
            authoritative_refunded_amount: activeRefund?.decimalAmount,
          });
        } else if (refundTarget === "subscription") {
          // Book EXACTLY the refunded amount (partial refunds reduce the
          // payment's net; only a full refund is terminal).
          await applySubscriptionRefund(supabase, intentId, event.id, {
            amount_refunded: activeRefund?.minorAmount ??
              charge.amount_refunded,
            amount_captured: charge.amount_captured,
            amount: charge.amount,
            currency: charge.currency,
          });
        }
        break;
      }

      default: {
        const lifecycleResult = await processStripeFinancialLifecycleEvent(
          supabase,
          lifecycleGateway,
          event,
        );
        if (lifecycleResult === "unrelated") {
          console.warn(`Unhandled event type: ${event.type}`);
        }
      }
    }

    // Settlement + credit succeeded (or was a no-op) — NOW record the dedup
    // marker. On a genuine replay this hits the unique 23505 and returns a 200
    // duplicate; any other insert error returns 5xx for Stripe to retry.
    const dedupResponse = await recordDedupMarker();
    if (dedupResponse) {
      return dedupResponse;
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
      },
    );
  }
};

// Only bind the HTTP listener when run as the function entrypoint — importing
// this module in tests (to unit-test creditFeeInvoice / handleStripeWebhook)
// must NOT start a server.
if (import.meta.main) {
  serve(handleStripeWebhook);
}
