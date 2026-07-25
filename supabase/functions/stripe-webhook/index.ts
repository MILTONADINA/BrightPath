// Edge Function: Stripe Webhook Handler
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";
import { fromStripeAmount } from "../_shared/stripe-amount.ts";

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

// Compute how much of a Stripe charge refund still needs to be reversed off the
// invoice ledger on THIS event.
//
// Stripe fires `charge.refunded` for BOTH full and partial refunds and sets
// `charge.amount_refunded` to the CUMULATIVE refunded total (in minor units /
// cents) across every refund issued so far on that charge — NOT just the delta
// for this event. A naive handler that reverses the full stored payment amount
// over-debits the invoice on a partial refund (e.g. reverses 5,000 when the
// operator only refunded 1,000), and a handler that reverses `amount_refunded`
// directly double-debits on the 2nd partial refund (it would reverse the running
// total again). So we track how much we have already reversed (persisted on the
// payment row's metadata.refunded_amount) and reverse only the new delta.
//
// All amounts here are in MAJOR units (currency, not cents): the caller converts
// `charge.amount_refunded` via fromStripeAmount(amount, charge.currency) before
// calling (smallest-unit -> major, currency-aware). `captured` is the original
// captured payment amount (row.amount). Returns:
//   - delta:         the amount to debit off the invoice on this event (>= 0,
//                    never more than what remains un-reversed of the capture);
//   - newReversed:   the new cumulative reversed total to persist;
//   - fullyRefunded: whether the whole captured amount is now refunded, so the
//                    payment row may terminally flip to 'refunded'. A partial
//                    refund leaves the row 'completed' so a LATER partial refund
//                    on the same charge still matches the source-state guard and
//                    keeps reversing its own delta.
export function computeRefundReversal(
  cumulativeRefunded: number,
  priorReversed: number,
  captured: number,
): { delta: number; newReversed: number; fullyRefunded: boolean } {
  const cap = Number.isFinite(captured) && captured > 0 ? captured : 0;
  // Clamp the cumulative refunded total to the captured amount — Stripe can in
  // theory report amount_refunded == amount, never more, but defend the ledger.
  const refundedTotal = Math.min(
    Math.max(Number.isFinite(cumulativeRefunded) ? cumulativeRefunded : 0, 0),
    cap,
  );
  const alreadyReversed = Math.max(
    Number.isFinite(priorReversed) ? priorReversed : 0,
    0,
  );
  // Round to 2dp (currency precision) to avoid float dust re-triggering credits.
  const delta = Math.max(
    0,
    Math.round((refundedTotal - alreadyReversed) * 100) / 100,
  );
  const newReversed = Math.round((alreadyReversed + delta) * 100) / 100;
  // Fully refunded within a 0.01 tolerance (same epsilon the mpesa/mtn/airtel
  // webhooks use when comparing callback-vs-stored amounts).
  const fullyRefunded = cap > 0 && refundedTotal >= cap - 0.01;
  return { delta, newReversed, fullyRefunded };
}

// A reconciled owner-subscription `subscription_payments` row. `amount` is the
// running NET captured by this PaymentIntent: the original capture minus any
// refund deltas already booked by earlier charge.refunded events (see
// computeSubscriptionRefundBooking).
export type SubscriptionPaymentRow = {
  id: string;
  tenant_id: string | null;
  amount: number | string | null;
  invoice_id: string | null;
};

// Book a Stripe refund on an owner-subscription payment by the amount ACTUALLY
// refunded — never the full capture. Before this, the charge.refunded fallback
// called reconcileSubscriptionPayment(completed -> refunded), which terminally
// flipped the WHOLE payment to 'refunded' (and the invoice to 'refunded') on a
// PARTIAL refund: every ledger consumer sums `amount` over status='completed'
// rows (create-stripe-payment-intent's outstanding-balance, backend
// settleSubscriptionPayment's coverage aggregate, finance listPayments), so a
// 100-of-500 refund erased the full 500 of revenue and reopened the invoice's
// entire balance.
//
// subscription_payments has NO metadata column (schema: id/tenant_id/invoice_id/
// amount/currency/payment_method/payment_reference/status/processed_at only),
// so unlike the fee path the prior reversed total cannot be persisted
// separately. Instead the row's `amount` IS the running net: a partial refund
// is booked by reducing `amount` by the newly-refunded delta, and the prior
// reversed total is recovered as (original capture - stored amount). The delta
// math is shared with the fee path via computeRefundReversal, so repeated
// partial refunds (Stripe's `amount_refunded` is CUMULATIVE) each book only
// their own increment, and a replay computes delta 0. All inputs are MAJOR
// units — the caller converts Stripe's minor-unit integers via
// fromStripeAmount. Only when the cumulative refund covers the whole capture
// does the row terminally flip to 'refunded' (dropping out of every
// completed-sum, i.e. zero net revenue — same end state as before).
export function computeSubscriptionRefundBooking(
  capturedOriginal: number,
  storedAmount: number,
  cumulativeRefunded: number,
): { delta: number; newAmount: number; fullyRefunded: boolean } {
  const stored = Number.isFinite(storedAmount) && storedAmount > 0
    ? storedAmount
    : 0;
  // The original capture comes from the charge (amount_captured). If absent,
  // fall back to the stored net — that degrades to "no prior partials" and can
  // only under-reverse, never over-reverse.
  const captured = Number.isFinite(capturedOriginal) && capturedOriginal > 0
    ? capturedOriginal
    : stored;
  const priorReversed = Math.max(
    Math.round((captured - stored) * 100) / 100,
    0,
  );
  const { delta, fullyRefunded } = computeRefundReversal(
    cumulativeRefunded,
    priorReversed,
    captured,
  );
  const newAmount = Math.max(Math.round((stored - delta) * 100) / 100, 0);
  return { delta, newAmount, fullyRefunded };
}

// Minimal structural surface of the supabase client used by
// applySubscriptionRefund — lets the regression test drive it with a fake that
// records every table write. The real supabase-js client satisfies it.
// deno-lint-ignore no-explicit-any
export type SubscriptionRefundDb = { from(table: string): any };

// Apply a charge.refunded event to the owner-subscription flow. Reads the
// completed subscription_payments row for the PaymentIntent, computes the
// newly-refunded delta (see computeSubscriptionRefundBooking) and books it:
//   PARTIAL -> amount -= delta, row stays 'completed' (a later refund on the
//              same charge still matches), linked invoice -> 'partial'
//              (payable again per payable-status.ts, so the tenant can re-pay
//              the refunded portion; paid_at cleared);
//   FULL    -> row -> 'refunded' (terminal), linked invoice -> 'refunded'.
// Every write is { error }-checked (supabase-js RESOLVES, never throws). The
// payment write is guarded by status='completed' AND amount=<read value> so a
// concurrent event that already booked a newer cumulative total makes this one
// a 0-row no-op instead of clobbering it. If the invoice write fails AFTER the
// payment write, the payment row is REVERTED and the error re-thrown so the
// webhook returns 5xx WITHOUT recording the dedup marker — Stripe's retry then
// re-books the whole refund; the webhook never ACKs an unpersisted state
// change.
export async function applySubscriptionRefund(
  db: SubscriptionRefundDb,
  intentId: string,
  charge: {
    amount_refunded?: number | null;
    amount_captured?: number | null;
    amount?: number | null;
    currency?: string | null;
  },
): Promise<void> {
  const { data: row, error: readError } = await db
    .from("subscription_payments")
    .select("id, tenant_id, amount, invoice_id")
    .eq("payment_reference", intentId)
    .eq("status", "completed")
    .maybeSingle();
  // Fail closed on an unreadable ledger — a silent null would drop the refund.
  if (readError) {
    throw new Error(
      `subscription refund read failed for ${intentId}: ${
        (readError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  // No completed row: no such subscription payment, or a replay after the
  // terminal 'refunded' flip — nothing to book.
  if (!row) return;

  const currency = charge.currency ?? "";
  const storedAmount = Number((row as SubscriptionPaymentRow).amount ?? 0);
  const capturedOriginal = fromStripeAmount(
    Number(charge.amount_captured ?? charge.amount ?? 0),
    currency,
  );
  const cumulativeRefunded = fromStripeAmount(
    Number(charge.amount_refunded ?? 0),
    currency,
  );
  const { delta, newAmount, fullyRefunded } = computeSubscriptionRefundBooking(
    capturedOriginal,
    storedAmount,
    cumulativeRefunded,
  );
  // Replay (this cumulative total is already booked) — nothing new to reverse.
  if (delta <= 0 && !fullyRefunded) return;

  const nowIso = new Date().toISOString();
  const paymentWrite = fullyRefunded
    ? { status: "refunded", processed_at: nowIso }
    : { amount: newAmount, processed_at: nowIso };
  const { data: updated, error: paymentError } = await db
    .from("subscription_payments")
    .update(paymentWrite)
    .eq("id", (row as SubscriptionPaymentRow).id)
    .eq("status", "completed")
    .eq("amount", storedAmount)
    .select("id");
  if (paymentError) {
    throw new Error(
      `subscription refund booking failed for ${intentId}: ${
        (paymentError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  // 0 rows matched: a concurrent event already re-booked this row (the amount
  // guard is the optimistic lock). Its cumulative total subsumes ours — no-op.
  if (!updated || updated.length === 0) return;

  const invoiceId = (row as SubscriptionPaymentRow).invoice_id;
  if (!invoiceId) return;
  const { error: invoiceError } = await db
    .from("subscription_invoices")
    .update(
      fullyRefunded
        ? { status: "refunded", paid_at: null }
        : { status: "partial", paid_at: null },
    )
    .eq("id", invoiceId);
  if (invoiceError) {
    // Revert the payment booking so Stripe's retry re-books BOTH writes.
    if (fullyRefunded) {
      await db
        .from("subscription_payments")
        .update({ status: "completed" })
        .eq("id", (row as SubscriptionPaymentRow).id)
        .eq("status", "refunded");
    } else {
      await db
        .from("subscription_payments")
        .update({ amount: storedAmount })
        .eq("id", (row as SubscriptionPaymentRow).id)
        .eq("amount", newAmount);
    }
    throw new Error(
      `subscription_invoices refund-flip failed for invoice ${invoiceId}: ${
        (invoiceError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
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

export const handleStripeWebhook = async (req: Request): Promise<Response> => {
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
          webhookSecret,
        );
      } catch (err) {
        console.error(
          "Webhook signature verification failed:",
          err instanceof Error ? err.message : String(err),
        );
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else {
      // SECURITY: Reject if no webhook secret configured (Fix #5)
      console.error(
        "STRIPE_WEBHOOK_SECRET not configured — rejecting unverified webhook",
      );
      return new Response(
        JSON.stringify({ error: "Webhook secret not configured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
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
    ): Promise<FeeRow[]> => {
      const { data: rows, error } = await supabase
        .from("payments")
        .update(data)
        .eq("payment_reference", paymentRef)
        .eq("status", fromStatus)
        .select("id, tenant_id, amount, invoice_id");
      // Surface a PostgREST failure instead of swallowing it: an unknown-column
      // write (e.g. a column that does not exist on `payments`) returns an error
      // and 0 rows, which would otherwise silently no-op the settlement — the
      // fee payment never flips to completed and the invoice is never credited.
      if (error) {
        console.error(
          `[Stripe Webhook] reconcileFeePayment update failed for ${paymentRef}:`,
          error,
        );
        throw error;
      }
      return (rows ?? []) as FeeRow[];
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
      // R75: the invoice write is the ONLY record that the tenant paid, and
      // subscription_invoices has NO reconciliation cron (only the 4 webhooks
      // touch it). supabase-js RESOLVES with { error } instead of throwing, so
      // an unchecked write left a paying tenant's invoice permanently unpaid ->
      // wrong dunning/suspension. On failure REVERT the subscription_payments
      // transition back to `fromStatus` and throw: the dedup marker is only
      // written after settlement, so Stripe's retry then re-drives the whole
      // hand-off (without the revert the retry would match 0 rows and no-op).
      const revertAndFail = async (invoiceError: { message?: string }) => {
        await supabase
          .from("subscription_payments")
          .update({ status: fromStatus })
          .eq("id", subRow.id)
          .eq("status", status);
        throw new Error(
          `subscription_invoices ${status}-flip failed for invoice ${subRow.invoice_id}: ${invoiceError?.message ?? "unknown"}`,
        );
      };
      // Credit the linked subscription invoice on success. subscription_invoices
      // is a full-payment model (no incremental amount_paid column): mark paid.
      if (status === "completed" && subRow.invoice_id) {
        const { error: invoiceError } = await supabase
          .from("subscription_invoices")
          .update({ status: "paid", paid_at: new Date().toISOString() })
          .eq("id", subRow.invoice_id);
        if (invoiceError) await revertAndFail(invoiceError);
      }
      // Refunds are NOT handled here: charge.refunded routes through
      // applySubscriptionRefund, which books the amount ACTUALLY refunded
      // (Stripe's cumulative amount_refunded) instead of terminally flipping
      // the whole payment — a partial refund must not erase the full capture.
    };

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
      if (!logTenantId) return null;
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
      if (!dedupError) return null;
      if (dedupError.code === "23505") {
        // Unique violation -> this event.id was already fully settled on an
        // earlier delivery; the re-run of the switch above was an idempotent
        // no-op (status guards / refunded_amount delta). Acknowledge as a
        // duplicate.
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
    //   pending   -> failed      (payment_failed)
    //   completed -> completed   (PARTIAL charge.refunded — row stays completed
    //                             so a later partial refund still matches)
    //   completed -> refunded    (FULL charge.refunded — terminal)
    // A refund can therefore never resurrect a payment to completed, and a
    // re-delivered succeeded after a refund matches 0 rows (no longer pending).
    // The webhook_logs dedup marker is now written AFTER this switch settles
    // (recordDedupMarker), so replay idempotency rests on these status guards
    // plus the refund path's cumulative refunded_amount delta (a replayed
    // partial refund recomputes delta 0), NOT on an up-front unique gate.
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        const feeRows = await reconcileFeePayment(paymentIntent.id, "pending", {
          status: "completed",
          metadata: { stripe_event_id: event.id },
        });

        if (feeRows.length > 0) {
          // Credit the linked invoice's amount_paid atomically — see
          // creditFeeInvoice. Only runs because the row transitioned
          // pending->completed above, so replays never re-credit.
          try {
            await creditFeeInvoice(supabase, feeRows[0], 1);
          } catch (creditErr) {
            // The credit failed AFTER the pending->completed flip committed.
            // REVERT the flip (guarded by status='completed' so only this
            // invocation's own flip is undone) so the payment returns to
            // 'pending' — re-arming both the idempotency gate and the
            // stale-payment cron — and return 5xx WITHOUT recording the dedup
            // marker so Stripe RETRIES and re-processes the credit cleanly.
            console.error(
              `[Stripe Webhook] Invoice credit failed for ${paymentIntent.id}; reverting completed->pending:`,
              creditErr,
            );
            await supabase
              .from("payments")
              .update({ status: "pending" })
              .eq("id", feeRows[0].id)
              .eq("status", "completed");
            return new Response(
              JSON.stringify({ error: "Invoice credit failed" }),
              {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              },
            );
          }
        } else if (!(await feePaymentExists(paymentIntent.id))) {
          // Only fall back to the subscription flow when there is genuinely no
          // fee row — not when the fee row exists but is already settled.
          await reconcileSubscriptionPayment(
            paymentIntent.id,
            "pending",
            "completed",
          );
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        const feeRows = await reconcileFeePayment(paymentIntent.id, "pending", {
          status: "failed",
          metadata: {
            stripe_event_id: event.id,
            failure_message: paymentIntent.last_payment_error?.message,
          },
        });
        if (
          feeRows.length === 0 && !(await feePaymentExists(paymentIntent.id))
        ) {
          await reconcileSubscriptionPayment(
            paymentIntent.id,
            "pending",
            "failed",
          );
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const intentId = typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : "";

        // Read the completed fee payment first so we can reverse only the
        // refunded DELTA. `charge.amount_refunded` is the CUMULATIVE refunded
        // total across all refunds on this charge (in cents); reversing the
        // full stored `amount` would over-debit a partial refund, and reversing
        // the running total directly would double-debit on the 2nd partial.
        const { data: feeRow } = await supabase
          .from("payments")
          .select("id, tenant_id, amount, invoice_id, metadata")
          .eq("payment_reference", intentId)
          .eq("status", "completed")
          .maybeSingle();

        if (feeRow) {
          const row = feeRow as FeeRow & {
            metadata: Record<string, unknown> | null;
          };
          const captured = Number(row.amount ?? 0);
          const priorReversed = Number(
            (row.metadata as { refunded_amount?: unknown } | null)
              ?.refunded_amount ?? 0,
          );
          // Stripe reports `amount_refunded` in the currency's SMALLEST unit,
          // but the multiplier is not always 100 — Stripe ZERO-DECIMAL
          // currencies (UGX, RWF, XOF, XAF, KMF, GNF, MGA, DJF, BIF, JPY, …)
          // bill in the major unit, so a flat /100 under-records those refunds
          // 100x. `charge.currency` is the charge's ISO code (already lowercase
          // from Stripe). fromStripeAmount mirrors create-stripe-payment-intent's
          // toStripeAmount so the value round-trips exactly.
          const cumulativeRefunded = fromStripeAmount(
            Number(charge.amount_refunded ?? 0),
            charge.currency ?? "",
          );
          const { delta, newReversed, fullyRefunded } = computeRefundReversal(
            cumulativeRefunded,
            priorReversed,
            captured,
          );

          // Flip to the terminal 'refunded' state ONLY when the whole capture
          // is refunded. A partial refund leaves the row 'completed' so a LATER
          // partial refund on the same charge still matches this source-state
          // guard and reverses its own delta. (The webhook_logs unique-event
          // gate above already drops exact event replays, so leaving the row
          // 'completed' does not re-credit on a redelivery.) The status guard
          // on the UPDATE makes the read->compute->write sequence safe against
          // a concurrent settlement: a racing event that already moved the row
          // matches 0 rows and is a no-op.
          const wroteStatus = fullyRefunded ? "refunded" : "completed";
          const { data: updated } = await supabase
            .from("payments")
            .update({
              status: wroteStatus,
              metadata: {
                ...(row.metadata ?? {}),
                stripe_event_id: event.id,
                refunded_amount: newReversed,
              },
            })
            .eq("id", row.id)
            .eq("status", "completed")
            .select("id");

          if ((updated?.length ?? 0) > 0 && delta > 0) {
            // Symmetric reversal: debit only the newly-refunded delta off the
            // invoice (sign=-1) so amount_paid + balance stay truthful instead
            // of reporting revenue that was handed back.
            try {
              await creditFeeInvoice(supabase, row, -1, delta);
            } catch (debitErr) {
              // The debit RPC failed AFTER the refund state (status +
              // refunded_amount) was written. REVERT the row to its pre-event
              // values (status 'completed', prior refunded_amount) so the
              // reversal is re-applied on Stripe's retry instead of being lost
              // — a re-delivery would otherwise match 0 rows (full refund) or
              // compute delta 0 (partial), never re-issuing the debit. Return
              // 5xx WITHOUT recording the dedup marker so Stripe retries.
              console.error(
                `[Stripe Webhook] Refund debit failed for ${intentId}; reverting ${wroteStatus}->completed:`,
                debitErr,
              );
              await supabase
                .from("payments")
                .update({
                  status: "completed",
                  metadata: { ...(row.metadata ?? {}) },
                })
                .eq("id", row.id)
                .eq("status", wroteStatus);
              return new Response(
                JSON.stringify({ error: "Invoice refund reversal failed" }),
                {
                  status: 500,
                  headers: {
                    ...corsHeaders,
                    "Content-Type": "application/json",
                  },
                },
              );
            }
          }
        } else if (!(await feePaymentExists(intentId))) {
          // Subscription fallback: book EXACTLY the refunded amount (partial
          // refunds reduce the payment's net; only a full refund is terminal).
          await applySubscriptionRefund(supabase, intentId, {
            amount_refunded: charge.amount_refunded,
            amount_captured: charge.amount_captured,
            amount: charge.amount,
            currency: charge.currency,
          });
        }
        break;
      }

      default:
        console.warn(`Unhandled event type: ${event.type}`);
    }

    // Settlement + credit succeeded (or was a no-op) — NOW record the dedup
    // marker. On a genuine replay this hits the unique 23505 and returns a 200
    // duplicate; any other insert error returns 5xx for Stripe to retry.
    const dedupResponse = await recordDedupMarker();
    if (dedupResponse) return dedupResponse;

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
