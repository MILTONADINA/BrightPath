// Edge Function: Stripe Webhook Handler
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";
import {
  type MobileMoneySettlementClient,
  settleMobileMoneyFeePayment,
} from "../_shared/mobile-money-settlement.ts";
import { fromStripeAmount } from "../_shared/stripe-amount.ts";
import {
  deriveSubscriptionInvoiceRefundStatus,
  recomputeSubscriptionInvoiceAfterRefund,
} from "./subscription-refund-coverage.ts";
import {
  StripeWebhookVerificationError,
  verifyStripeWebhookEvent,
} from "./tenant-signing-secret.ts";

export { deriveSubscriptionInvoiceRefundStatus };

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
  // Stripe reports cumulative refunds in integer minor units before the caller
  // converts them to major units. Do not apply the callback amount-mismatch
  // epsilon here: for USD, cap - 0.01 erases a real, collectible final cent and
  // terminalizes the row before Stripe can deliver that last refund event.
  const fullyRefunded = cap > 0 && refundedTotal >= cap;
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
  status?: string | null;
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
export type SubscriptionSettlementDb =
  & SubscriptionRefundDb
  & MobileMoneySettlementClient;

type CheckedWriteResult = {
  data?: Array<{ id: string }> | null;
  error?: { message?: string } | null;
};

/**
 * Confirm that a compensating write both executed and matched the row it was
 * meant to restore. Supabase resolves database failures in `{ error }`; merely
 * awaiting a rollback can therefore leave a terminal payment state in place,
 * causing the provider retry to no-op while its invoice remains wrong.
 */
export async function requireMatchedRollback(
  write: PromiseLike<CheckedWriteResult>,
  context: string,
): Promise<void> {
  const { data, error } = await write;
  if (error || !data || data.length === 0) {
    throw new Error(
      `${context}: ${error?.message ?? "rollback matched no row"}`,
    );
  }
}

type ClaimedSubscriptionPayment = {
  id: string;
  tenant_id: string;
  invoice_id: string | null;
  amount: number | string | null;
  currency: string | null;
};

type SubscriptionInvoiceSettlementRow = {
  id: string;
  status: string | null;
  total_amount: number | string | null;
  currency: string | null;
};

const TERMINAL_SUBSCRIPTION_INVOICE_STATUSES = new Set([
  "paid",
  "cancelled",
  "void",
  "refunded",
]);

/**
 * Parse a Decimal(15,2) value without passing through floating-point math.
 * PostgREST normally returns PostgreSQL Decimal as a string, but accepting a
 * finite number keeps test doubles and legacy responses fail-safe too.
 */
function decimalToMinorUnits(value: unknown, context: string): bigint {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    (typeof value === "number" && !Number.isFinite(value))
  ) {
    throw new Error(`${context} is not a valid monetary amount`);
  }
  const text = String(value).trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) {
    throw new Error(`${context} is not a valid Decimal(15,2) amount`);
  }
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
}

/**
 * Reconcile a Stripe owner-subscription status change. A successful capture is
 * claimed once, then the invoice status is recomputed from every COMPLETED
 * payment linked to it. Non-success statuses change only the payment row. A
 * retryable failed intent is re-armed to pending before the success path claims
 * it.
 */
export async function reconcileStripeSubscriptionPayment(
  db: SubscriptionSettlementDb,
  paymentRef: string,
  fromStatus: string,
  status: string,
): Promise<boolean> {
  const processedAt = new Date().toISOString();

  if (status === "completed") {
    const { data: candidateData, error: candidateError } = await db
      .from("subscription_payments")
      .select("id, tenant_id")
      .eq("payment_reference", paymentRef)
      .eq("status", fromStatus)
      .maybeSingle();
    if (candidateError) {
      throw new Error(
        `subscription_payments completed lookup failed for ${paymentRef}: ${
          (candidateError as { message?: string })?.message ?? "unknown"
        }`,
      );
    }
    let candidate = candidateData as {
      id: string;
      tenant_id: string | null;
    } | null;
    if (!candidate) return false;
    if (!candidate.tenant_id) {
      throw new Error(`subscription payment ${paymentRef} has no tenant`);
    }

    if (fromStatus === "failed") {
      const { data, error } = await db
        .from("subscription_payments")
        .update({ status: "pending", processed_at: null })
        .eq("id", candidate.id)
        .eq("tenant_id", candidate.tenant_id)
        .eq("status", "failed")
        .select("id, tenant_id");
      if (error) {
        throw new Error(
          `subscription_payments completed re-arm failed for ${paymentRef}: ${
            (error as { message?: string })?.message ?? "unknown"
          }`,
        );
      }
      candidate = (data?.[0] ?? null) as {
        id: string;
        tenant_id: string | null;
      } | null;
      if (!candidate) return false;
    }

    const { data: claimedRows, error: claimError } = await db
      .from("subscription_payments")
      .update({
        status: "completed",
        processed_at: processedAt,
        updated_at: processedAt,
      })
      .eq("id", candidate.id)
      .eq("tenant_id", candidate.tenant_id)
      .eq("status", "pending")
      .select("id, tenant_id, invoice_id, amount, currency");
    if (claimError) {
      throw new Error(
        `subscription payment claim failed for ${paymentRef}: ${
          (claimError as { message?: string })?.message ?? "unknown"
        }`,
      );
    }
    const claimed = claimedRows?.[0] as
      | ClaimedSubscriptionPayment
      | undefined;
    if (!claimed) return false;
    if (!claimed.invoice_id) return true;

    try {
      const { data: invoiceData, error: invoiceError } = await db
        .from("subscription_invoices")
        .select("id, status, total_amount, currency")
        .eq("id", claimed.invoice_id)
        .eq("tenant_id", claimed.tenant_id)
        .maybeSingle();
      if (invoiceError || !invoiceData) {
        throw new Error(
          `subscription invoice read failed for ${claimed.invoice_id}: ${
            (invoiceError as { message?: string } | null)?.message ??
              "linked invoice was missing"
          }`,
        );
      }
      const invoice = invoiceData as SubscriptionInvoiceSettlementRow;
      const invoiceStatus = (invoice.status ?? "").toLowerCase();

      if (TERMINAL_SUBSCRIPTION_INVOICE_STATUSES.has(invoiceStatus)) {
        const { data: quarantined, error: quarantineError } = await db
          .from("subscription_payments")
          .update({ status: "refund_required", updated_at: processedAt })
          .eq("id", claimed.id)
          .eq("tenant_id", claimed.tenant_id)
          .eq("status", "completed")
          .select("id");
        if (quarantineError || !quarantined || quarantined.length === 0) {
          throw new Error(
            `late subscription payment quarantine failed for ${paymentRef}: ${
              (quarantineError as { message?: string } | null)?.message ??
                "write matched no row"
            }`,
          );
        }
        return true;
      }

      const { data: completedRows, error: completedError } = await db
        .from("subscription_payments")
        .select("amount, currency")
        .eq("invoice_id", claimed.invoice_id)
        .eq("tenant_id", claimed.tenant_id)
        .eq("status", "completed");
      if (completedError) {
        throw new Error(
          `completed subscription payment read failed for ${claimed.invoice_id}: ${
            (completedError as { message?: string })?.message ?? "unknown"
          }`,
        );
      }

      const invoiceCurrency = String(invoice.currency ?? "USD").toUpperCase();
      let completedMinorUnits = 0n;
      for (const row of completedRows ?? []) {
        const paymentCurrency = String(row.currency ?? "USD").toUpperCase();
        if (paymentCurrency !== invoiceCurrency) {
          throw new Error(
            `completed ${paymentCurrency} payment cannot settle ${invoiceCurrency} invoice ${claimed.invoice_id}`,
          );
        }
        completedMinorUnits += decimalToMinorUnits(
          row.amount,
          `subscription payment amount for invoice ${claimed.invoice_id}`,
        );
      }
      const invoiceTotalMinorUnits = decimalToMinorUnits(
        invoice.total_amount,
        `subscription invoice total ${claimed.invoice_id}`,
      );
      const covered = completedMinorUnits >= invoiceTotalMinorUnits;

      // Residual race: these reads and the write are separate PostgREST
      // transactions. A concurrent payment/refund can change COMPLETED coverage
      // after the sum but before this update. Closing that window requires an
      // owner-gated PostgreSQL RPC that locks and recomputes the invoice.
      let invoiceUpdate = db
        .from("subscription_invoices")
        .update({
          status: covered ? "paid" : "partial",
          paid_at: covered ? processedAt : null,
          updated_at: processedAt,
        })
        .eq("id", claimed.invoice_id)
        .eq("tenant_id", claimed.tenant_id);
      invoiceUpdate = invoice.status === null
        ? invoiceUpdate.is("status", null)
        : invoiceUpdate.eq("status", invoice.status);
      const { data: updatedInvoices, error: invoiceWriteError } =
        await invoiceUpdate.select("id");
      if (
        invoiceWriteError || !updatedInvoices || updatedInvoices.length === 0
      ) {
        throw new Error(
          `subscription invoice coverage update failed for ${claimed.invoice_id}: ${
            (invoiceWriteError as { message?: string } | null)?.message ??
              "write matched no row"
          }`,
        );
      }
      return true;
    } catch (error) {
      await requireMatchedRollback(
        db
          .from("subscription_payments")
          .update({
            status: "pending",
            processed_at: null,
            updated_at: processedAt,
          })
          .eq("id", claimed.id)
          .eq("tenant_id", claimed.tenant_id)
          .eq("status", "completed")
          .select("id"),
        `subscription payment settlement rollback failed for ${paymentRef}`,
      );
      throw error;
    }
  }

  const { data: subRows, error: subPaymentError } = await db
    .from("subscription_payments")
    .update({ status, processed_at: processedAt })
    .eq("payment_reference", paymentRef)
    .eq("status", fromStatus)
    .select("id, tenant_id, invoice_id, amount");
  if (subPaymentError) {
    throw new Error(
      `subscription_payments ${status}-flip failed for ${paymentRef}: ${
        (subPaymentError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }

  const subRow = subRows?.[0] as
    | (SubscriptionPaymentRow & { tenant_id: string })
    | undefined;
  if (!subRow) return false;
  return true;
}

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
  const readForStatus = (status: "completed" | "refund_required") =>
    db
      .from("subscription_payments")
      .select("id, tenant_id, amount, invoice_id, status")
      .eq("payment_reference", intentId)
      .eq("status", status)
      .maybeSingle();
  let { data: row, error: readError } = await readForStatus("completed");
  // Fail closed on an unreadable ledger — a silent null would drop the refund.
  if (readError) {
    throw new Error(
      `subscription refund read failed for ${intentId}: ${
        (readError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  if (!row) {
    const refundRequiredRead = await readForStatus("refund_required");
    row = refundRequiredRead.data;
    readError = refundRequiredRead.error;
    if (readError) {
      throw new Error(
        `subscription refund-required read failed for ${intentId}: ${
          (readError as { message?: string })?.message ?? "unknown"
        }`,
      );
    }
  }
  // No completed/refund-required row: no such payment, or a replay after the
  // terminal 'refunded' flip — nothing to book.
  if (!row) return;

  const currency = charge.currency ?? "";
  const tenantId = (row as SubscriptionPaymentRow).tenant_id;
  if (!tenantId) {
    throw new Error(`subscription refund row ${intentId} has no tenant`);
  }
  const storedAmount = Number((row as SubscriptionPaymentRow).amount ?? 0);
  const sourceStatus = (row as SubscriptionPaymentRow).status ===
      "refund_required"
    ? "refund_required"
    : "completed";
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
    .eq("tenant_id", tenantId)
    .eq("status", sourceStatus)
    .eq("amount", storedAmount)
    .select("id");
  if (paymentError) {
    throw new Error(
      `subscription refund booking failed for ${intentId}: ${
        (paymentError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  // A zero-row optimistic-lock miss does NOT prove the winner booked a newer
  // cumulative total: an older 100 refund can beat a concurrent 250 refund.
  // Throw so Stripe retries and recomputes from the winner's stored amount;
  // treating this as success used to ACK the 250 event while booking only 100.
  if (!updated || updated.length === 0) {
    throw new Error(
      `subscription refund concurrent booking conflict for ${intentId}`,
    );
  }

  // Cash linked to a terminal invoice was never recognized as subscription
  // revenue. Book the provider refund on the payment row only and preserve the
  // invoice's terminal lifecycle state.
  if (sourceStatus === "refund_required") return;

  const invoiceId = (row as SubscriptionPaymentRow).invoice_id;
  if (!invoiceId) return;
  try {
    await recomputeSubscriptionInvoiceAfterRefund(db, invoiceId, tenantId);
  } catch (invoiceError) {
    // Revert the payment booking so Stripe's retry re-books BOTH writes.
    const rollback = fullyRefunded
      ? db
        .from("subscription_payments")
        .update({ status: "completed" })
        .eq("id", (row as SubscriptionPaymentRow).id)
        .eq("tenant_id", tenantId)
        .eq("status", "refunded")
        .select("id")
      : db
        .from("subscription_payments")
        .update({ amount: storedAmount })
        .eq("id", (row as SubscriptionPaymentRow).id)
        .eq("tenant_id", tenantId)
        .eq("amount", newAmount)
        .select("id");
    try {
      await requireMatchedRollback(
        rollback,
        `subscription payment refund rollback failed for ${intentId}`,
      );
    } catch (rollbackError) {
      throw new Error(
        `subscription_invoices refund-flip failed for invoice ${invoiceId}; ${
          rollbackError instanceof Error
            ? rollbackError.message
            : String(rollbackError)
        }`,
      );
    }
    throw new Error(
      `subscription_invoices refund-flip failed for invoice ${invoiceId}: ${
        invoiceError instanceof Error
          ? invoiceError.message
          : String(invoiceError)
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
 * Book the newly-refunded portion of a Stripe student-fee payment.
 *
 * The metadata refunded_amount field is the optimistic-lock token. A partial
 * refund deliberately leaves status='completed', so a status-only UPDATE let
 * concurrent deliveries both win and both debit the invoice. Guarding the
 * exact prior cumulative amount makes only one writer win; a loser throws so
 * Stripe retries and recomputes its delta from the committed winner.
 */
export async function applyFeeRefund(
  db: FeeRefundDb,
  intentId: string,
  eventId: string,
  charge: {
    amount_refunded?: number | null;
    currency?: string | null;
  },
): Promise<boolean> {
  const { data: feeRow, error: readError } = await db
    .from("payments")
    .select("id, tenant_id, amount, invoice_id, metadata")
    .eq("payment_reference", intentId)
    .eq("status", "completed")
    .maybeSingle();
  if (readError) {
    throw new Error(
      `fee refund read failed for ${intentId}: ${
        (readError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  if (!feeRow) return false;

  const row = feeRow as FeeRow & {
    metadata: Record<string, unknown> | null;
  };
  if (!row.tenant_id) {
    throw new Error(`fee refund row ${intentId} has no tenant`);
  }
  const priorMetadata = row.metadata &&
      typeof row.metadata === "object" &&
      !Array.isArray(row.metadata)
    ? row.metadata
    : null;
  const rawPriorReversed = priorMetadata?.refunded_amount;
  const priorReversed = Number(rawPriorReversed ?? 0);
  const cumulativeRefunded = fromStripeAmount(
    Number(charge.amount_refunded ?? 0),
    charge.currency ?? "",
  );
  const { delta, newReversed, fullyRefunded } = computeRefundReversal(
    cumulativeRefunded,
    priorReversed,
    Number(row.amount ?? 0),
  );

  // Sequential replay: this cumulative amount was already booked.
  if (delta <= 0) return true;

  const wroteStatus = fullyRefunded ? "refunded" : "completed";
  const newMetadata = {
    ...(priorMetadata ?? {}),
    stripe_event_id: eventId,
    refunded_amount: newReversed,
  };
  let booking = db
    .from("payments")
    .update({ status: wroteStatus, metadata: newMetadata })
    .eq("id", row.id)
    .eq("tenant_id", row.tenant_id)
    .eq("status", "completed");
  // JSON `eq` stringifies objects as "[object Object]" in postgrest-js. Filter
  // the scalar JSON path instead, using IS NULL when no prior marker exists.
  booking = rawPriorReversed == null
    ? booking.is("metadata->>refunded_amount", null)
    : booking.eq(
      "metadata->>refunded_amount",
      String(rawPriorReversed),
    );
  const { data: updated, error: bookingError } = await booking.select("id");
  if (bookingError) {
    throw new Error(
      `fee refund booking failed for ${intentId}: ${
        (bookingError as { message?: string })?.message ?? "unknown"
      }`,
    );
  }
  if (!updated || updated.length === 0) {
    throw new Error(`fee refund concurrent booking conflict for ${intentId}`);
  }

  try {
    await creditFeeInvoice(db, row, -1, delta);
  } catch (debitError) {
    // Restore exactly the state this invocation replaced. Check both `{error}`
    // and row count: an unchecked/zero-row rollback leaves refunded_amount
    // advanced, so every retry computes delta=0 and the real refund is lost.
    let rollback = db
      .from("payments")
      .update({ status: "completed", metadata: priorMetadata })
      .eq("id", row.id)
      .eq("tenant_id", row.tenant_id)
      .eq("status", wroteStatus);
    rollback = rollback.eq(
      "metadata->>refunded_amount",
      String(newReversed),
    );
    try {
      await requireMatchedRollback(
        rollback.select("id"),
        `fee refund rollback failed for ${intentId}`,
      );
    } catch (rollbackError) {
      throw new Error(
        `invoice refund reversal failed for ${intentId}; ${
          rollbackError instanceof Error
            ? rollbackError.message
            : String(rollbackError)
        }`,
      );
    }
    throw debitError;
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
    //   failed    -> completed   (same PaymentIntent succeeds after retry)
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
        if (refundTarget === "fee") {
          await applyFeeRefund(supabase, intentId, event.id, {
            amount_refunded: charge.amount_refunded,
            currency: charge.currency,
          });
        } else if (refundTarget === "subscription") {
          // Book EXACTLY the refunded amount (partial refunds reduce the
          // payment's net; only a full refund is terminal).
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
