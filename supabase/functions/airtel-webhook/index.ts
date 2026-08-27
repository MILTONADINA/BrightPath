import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { persistAirtelPaymentNotification } from "./payment-notification.ts";
import { timingSafeEqual } from "../_shared/constant-time.ts";
import {
  type MobileMoneyNotificationPayment,
  notificationFailureStatus,
  paymentNotificationId,
} from "../_shared/mobile-money-payment-notification.ts";
import {
  canonicalAuthenticatedProviderAmount,
  transitionPaymentState,
} from "../_shared/mobile-money-payment-state.ts";
import { isCreditedFeeSettlement } from "../_shared/mobile-money-notification-eligibility.ts";
import {
  type MobileMoneySettlementClient,
  settleMobileMoneyFeePayment,
  settleMobileMoneySubscriptionPayment,
} from "../_shared/mobile-money-settlement.ts";
import { createCanonicalMobileMoneySettlementClient } from "../_shared/canonical-mobile-money-settlement.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";

// Webhooks are server-to-server — no CORS headers are needed or sent.
const JSON_HEADERS = { "Content-Type": "application/json" };

interface AirtelCallback {
  transaction?: {
    id: string;
    status: string;
    message?: string;
    airtel_money_id?: string;
    amount?: unknown;
  };
}

interface AirtelCorrelation {
  __providerCorrelation: true;
  provider: "airtel";
  tenantId: string;
  paymentTable: "payments" | "subscription_payments";
  paymentId: string;
}

const AIRTEL_STATUSES = new Set(["SUCCESS", "TS", "TF", "FAILED", "TA", "TIP"]);

function exactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean {
  const keys = Object.keys(value);
  return required.every((key) => keys.includes(key)) &&
    keys.every((key) => required.includes(key) || optional.includes(key));
}

function validAirtelCorrelation(value: unknown): value is AirtelCorrelation {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return exactKeys(row, [
    "__providerCorrelation",
    "provider",
    "tenantId",
    "paymentTable",
    "paymentId",
  ]) && row.__providerCorrelation === true && row.provider === "airtel" &&
    typeof row.tenantId === "string" && row.tenantId.trim().length > 0 &&
    typeof row.paymentId === "string" && row.paymentId.trim().length > 0 &&
    (row.paymentTable === "payments" ||
      row.paymentTable === "subscription_payments");
}

export function decodeAirtelCallback(value: unknown): AirtelCallback | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const root = value as Record<string, unknown>;
  if (
    !exactKeys(root, ["transaction"]) || !root.transaction ||
    typeof root.transaction !== "object" || Array.isArray(root.transaction)
  ) {
    return null;
  }
  const transaction = root.transaction as Record<string, unknown>;
  if (
    !exactKeys(transaction, ["id", "status"], [
      "message",
      "airtel_money_id",
      "amount",
    ]) || typeof transaction.id !== "string" || !transaction.id.trim() ||
    typeof transaction.status !== "string" ||
    !AIRTEL_STATUSES.has(transaction.status) ||
    (transaction.message !== undefined &&
      typeof transaction.message !== "string") ||
    (transaction.airtel_money_id !== undefined &&
      (typeof transaction.airtel_money_id !== "string" ||
        !transaction.airtel_money_id.trim())) ||
    (transaction.amount !== undefined &&
      canonicalAuthenticatedProviderAmount(transaction.amount) === null) ||
    ((transaction.status === "SUCCESS" || transaction.status === "TS") &&
      canonicalAuthenticatedProviderAmount(transaction.amount) === null)
  ) {
    return null;
  }
  return value as AirtelCallback;
}

export interface AirtelWebhookDependencies {
  supabase?: any;
  webhookSecret?: string;
  settlementClient?: MobileMoneySettlementClient;
}

export type AirtelSubscriptionReconciliation =
  | "settled"
  | "quarantined"
  | "failed"
  | "pending"
  | "retryable";

function subscriptionReconciliationResponse(
  result: Exclude<AirtelSubscriptionReconciliation, "retryable">,
): Response {
  const body = result === "settled"
    ? { success: true }
    : result === "quarantined"
    ? { success: false, needs_review: true }
    : result === "failed"
    ? { success: false, terminal: true }
    : { success: false, pending: true };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: JSON_HEADERS,
  });
}

async function persistNotificationOrRespond(
  supabase: any,
  payment: MobileMoneyNotificationPayment,
): Promise<Response | null> {
  const result = await persistAirtelPaymentNotification(supabase, payment);
  const failureStatus = notificationFailureStatus(result);
  if (failureStatus === null) return null;

  console.error(
    "[Airtel Webhook] Payment notification persistence failed:",
    result.error,
  );
  return new Response(
    JSON.stringify({
      error: "Payment notification persistence failed",
      retryable: failureStatus === 503,
    }),
    { status: failureStatus, headers: JSON_HEADERS },
  );
}

export const handleAirtelWebhook = async (
  req: Request,
  dependencies: AirtelWebhookDependencies = {},
) => {
  // Webhooks accept POST only — no OPTIONS preflight needed.
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: JSON_HEADERS,
    });
  }

  try {
    // --- Webhook secret validation ---
    // Airtel sends a pre-shared token in the Authorization header or X-Callback-Token.
    // Reject requests without a valid token to prevent spoofed callbacks.
    const webhookSecret = dependencies.webhookSecret ??
      Deno.env.get("AIRTEL_WEBHOOK_SECRET");
    if (webhookSecret) {
      const authHeader = req.headers.get("authorization") ||
        req.headers.get("x-callback-token") || "";
      const token = authHeader.replace(/^Bearer\s+/i, "");
      if (!timingSafeEqual(token, webhookSecret)) {
        console.warn("[Airtel Webhook] REJECTED — invalid webhook secret");
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 401,
          headers: JSON_HEADERS,
        });
      }
    } else {
      console.error(
        "[Airtel Webhook] AIRTEL_WEBHOOK_SECRET not configured — rejecting all requests",
      );
      return new Response(
        JSON.stringify({ error: "Webhook secret not configured" }),
        {
          status: 503,
          headers: JSON_HEADERS,
        },
      );
    }

    const supabase = dependencies.supabase ?? createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const settlementClient = dependencies.settlementClient ??
      (dependencies.supabase as MobileMoneySettlementClient | undefined) ??
      createCanonicalMobileMoneySettlementClient({
        backendUrl: Deno.env.get("BACKEND_URL") ?? "",
        serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      });

    const data = decodeAirtelCallback(await req.json());
    if (!data) {
      return new Response(JSON.stringify({ error: "Invalid callback" }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }
    const transactionId = data.transaction?.id;
    const status = data.transaction?.status;

    if (!transactionId) {
      console.warn("[Airtel Webhook] Missing transaction ID");
      return new Response(
        JSON.stringify({ message: "Missing transaction ID" }),
        {
          status: 400,
          headers: JSON_HEADERS,
        },
      );
    }

    // INV-TENANCY-007: resolve one globally unique, server-authored callback
    // provenance record before reading either service-role money ledger. A
    // provider reference alone is not tenant or ledger authority.
    const { data: correlationRow, error: correlationError } = await supabase
      .from("idempotency_keys")
      .select("tenant_id, response")
      .eq("key", `provider-correlation:airtel:${transactionId}`)
      .maybeSingle();
    const correlation = correlationRow?.response;
    if (
      correlationError || !validAirtelCorrelation(correlation) ||
      correlationRow.tenant_id !== correlation.tenantId
    ) {
      console.error(
        "[Airtel Webhook] Missing or invalid callback provenance:",
        transactionId,
        correlationError,
      );
      return new Response(
        JSON.stringify({ error: "Airtel callback correlation is unavailable" }),
        { status: 503, headers: JSON_HEADERS },
      );
    }

    // Read only the exact tenant/table/id/reference selected by the durable
    // correlation. Fee creation historically used both canonical Airtel method
    // aliases, while owner subscriptions use `airtel_money` in their own table.
    const { data: existingPayment, error: existingPaymentError } =
      correlation.paymentTable === "payments"
        ? await supabase
          .from("payments")
          .select(
            "id, status, amount, currency, student_id, guardian_id, processed_by, tenant_id, invoice_id, metadata, payment_method, payment_reference",
          )
          .eq("id", correlation.paymentId)
          .eq("tenant_id", correlation.tenantId)
          .eq("payment_reference", transactionId)
          .in("payment_method", ["airtel", "airtel_money"])
          .in("status", ["completed", "failed"])
          .maybeSingle()
        : { data: null, error: null };
    if (existingPaymentError) {
      throw new Error(
        `Fee payment idempotency lookup failed: ${existingPaymentError.message}`,
      );
    }

    const { data: existingSub, error: existingSubError } =
      correlation.paymentTable === "subscription_payments"
        ? await supabase
          .from("subscription_payments")
          .select(
            "id, status, amount, currency, invoice_id, tenant_id, payment_reference, payment_method",
          )
          .eq("id", correlation.paymentId)
          .eq("tenant_id", correlation.tenantId)
          .eq("payment_reference", transactionId)
          .eq("payment_method", "airtel_money")
          .in("status", ["completed", "failed", "refund_required"])
          .maybeSingle()
        : { data: null, error: null };
    if (existingSubError) {
      throw new Error(
        `Subscription payment idempotency lookup failed: ${existingSubError.message}`,
      );
    }

    if (
      existingPayment && (status === "SUCCESS" || status === "TS")
    ) {
      const providerAmount = canonicalAuthenticatedProviderAmount(
        data.transaction?.amount,
      );
      if (!providerAmount) {
        return new Response(
          JSON.stringify({ error: "Provider amount was not usable" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      const processedAt = new Date().toISOString();
      const settlement = await settleMobileMoneyFeePayment(settlementClient, {
        paymentId: existingPayment.id,
        tenantId: existingPayment.tenant_id,
        providerAmount,
        providerCurrency: "KES",
        providerReference: transactionId,
        provider: "airtel",
        metadata: {
          ...(existingPayment.metadata as Record<string, unknown> || {}),
          airtelMoneyId: data.transaction?.airtel_money_id,
          transactionDate: processedAt,
          receipt_notification_id: await paymentNotificationId(
            "airtel",
            existingPayment.id,
          ),
          receipt_provider: "airtel",
        },
        processedAt,
      });
      if (
        settlement.state === "retryable-error" ||
        settlement.state === "unchanged"
      ) {
        return new Response(
          JSON.stringify({ error: "Payment settlement replay was not proven" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      if (settlement.state === "settled") {
        const notificationFailure = await persistNotificationOrRespond(
          supabase,
          existingPayment,
        );
        if (notificationFailure) return notificationFailure;
      }
      return new Response(
        JSON.stringify({
          message: "Already processed",
          ...(settlement.state === "quarantined" ? { needs_review: true } : {}),
        }),
        { status: 200, headers: JSON_HEADERS },
      );
    }

    if (existingSub && (status === "SUCCESS" || status === "TS")) {
      const result = await reconcileSubscription(
        supabase,
        existingSub,
        status,
        data.transaction?.amount,
        data.transaction?.message,
        transactionId,
        settlementClient,
      );
      if (result === "retryable") {
        return new Response(
          JSON.stringify({
            error: "Subscription settlement replay was not proven",
          }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      return subscriptionReconciliationResponse(result);
    }

    if (existingPayment || existingSub) {
      console.info(
        "[Airtel Webhook] Already processed:",
        transactionId,
        (existingPayment ?? existingSub)?.status,
      );
      return new Response(JSON.stringify({ message: "Already processed" }), {
        status: 200,
        headers: JSON_HEADERS,
      });
    }

    // Find pending student-fee payment
    const { data: pendingPayment, error: pendingPaymentError } =
      correlation.paymentTable === "payments"
        ? await supabase
          .from("payments")
          .select(
            "id, payment_reference, status, metadata, invoice_id, amount, currency, student_id, guardian_id, processed_by, tenant_id, payment_method",
          )
          .eq("id", correlation.paymentId)
          .eq("tenant_id", correlation.tenantId)
          .eq("payment_reference", transactionId)
          .in("payment_method", ["airtel", "airtel_money"])
          .eq("status", "pending")
          .maybeSingle()
        : { data: null, error: null };
    if (pendingPaymentError) {
      throw new Error(
        `Pending fee payment lookup failed: ${pendingPaymentError.message}`,
      );
    }

    // Fall back to a pending owner-subscription payment.
    const { data: pendingSub, error: pendingSubError } =
      correlation.paymentTable === "subscription_payments"
        ? await supabase
          .from("subscription_payments")
          .select(
            "id, payment_reference, status, invoice_id, amount, currency, tenant_id, payment_method",
          )
          .eq("id", correlation.paymentId)
          .eq("tenant_id", correlation.tenantId)
          .eq("payment_reference", transactionId)
          .eq("payment_method", "airtel_money")
          .eq("status", "pending")
          .maybeSingle()
        : { data: null, error: null };
    if (pendingSubError) {
      throw new Error(
        `Pending subscription payment lookup failed: ${pendingSubError.message}`,
      );
    }

    if (!pendingPayment && pendingSub) {
      const reconciled = await reconcileSubscription(
        supabase,
        pendingSub,
        status,
        data.transaction?.amount,
        data.transaction?.message,
        transactionId,
        settlementClient,
      );
      if (reconciled === "retryable") {
        // The canonical backend transaction failed and PostgreSQL rolled every
        // write back. Return 5xx so Airtel retries the still-pending hand-off.
        return new Response(
          JSON.stringify({ error: "Subscription invoice update failed" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      return subscriptionReconciliationResponse(reconciled);
    }

    if (!pendingPayment) {
      console.warn(
        "[Airtel Webhook] No pending payment found for:",
        transactionId,
      );
      if (status === "SUCCESS" || status === "TS") {
        return new Response(
          JSON.stringify({
            error: "Captured payment has no owned local target",
          }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      return new Response(JSON.stringify({ message: "Payment not found" }), {
        status: 200,
        headers: JSON_HEADERS,
      });
    }

    if (status === "SUCCESS" || status === "TS") {
      // --- Amount validation ---
      // Exact minor-unit equality is mandatory; unusable or one-cent-different
      // provider amounts are quarantined rather than rounded into legitimacy.
      const callbackAmount = data.transaction?.amount;
      const providerAmount = canonicalAuthenticatedProviderAmount(
        callbackAmount,
      );
      if (!providerAmount) {
        return new Response(
          JSON.stringify({ error: "Provider amount was not usable" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }

      // One database transaction claims the payment, credits the invoice, and
      // writes its allocation. Any downstream failure aborts the statement, so
      // the payment remains pending and no fallible network compensation can
      // strand it as completed beside an uncredited invoice.
      const transactionDate = new Date().toISOString();
      const receiptNotificationId = await paymentNotificationId(
        "airtel",
        pendingPayment.id,
      );
      const settlement = await settleMobileMoneyFeePayment(settlementClient, {
        paymentId: pendingPayment.id,
        tenantId: pendingPayment.tenant_id,
        providerAmount,
        providerCurrency: "KES",
        providerReference: transactionId,
        provider: "airtel",
        metadata: {
          ...(pendingPayment.metadata as Record<string, unknown> || {}),
          airtelMoneyId: data.transaction?.airtel_money_id,
          transactionDate,
          receipt_notification_id: receiptNotificationId,
          receipt_provider: "airtel",
        },
        processedAt: transactionDate,
      });

      if (settlement.state === "retryable-error") {
        console.error(
          "[Airtel Webhook] Atomic fee settlement failed:",
          settlement.error,
        );
        return new Response(
          JSON.stringify({ error: "Payment settlement failed" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      if (settlement.state === "quarantined") {
        // Captured cash was persisted as completed/unmatched + needs_review.
        // Do not emit an invoice-credit receipt for money no invoice received.
        return new Response(
          JSON.stringify({ success: true, needs_review: true }),
          { status: 200, headers: JSON_HEADERS },
        );
      }

      // A clean 'unchanged' result means another callback won the pending-row
      // lock. Re-read its authoritative terminal substate: the winner may have
      // quarantined an amount mismatch, which must never emit a success receipt.
      if (settlement.state === "unchanged") {
        return new Response(
          JSON.stringify({ error: "Payment settlement claim was not proven" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }

      if (isCreditedFeeSettlement(settlement)) {
        const paymentForNotification = {
          ...pendingPayment,
          status: "completed",
        };
        const notificationFailure = await persistNotificationOrRespond(
          supabase,
          paymentForNotification,
        );
        if (notificationFailure) return notificationFailure;
      }
    } else if (["TF", "FAILED"].includes(String(status).toUpperCase())) {
      // Mark payment as failed (only if still pending — optimistic lock)
      const failure = await transitionPaymentState(supabase, {
        table: "payments",
        id: pendingPayment.id,
        tenantId: pendingPayment.tenant_id,
        fromStatus: "pending",
        paymentReference: transactionId,
        paymentMethod: pendingPayment.payment_method,
        values: {
          status: "failed",
          metadata: {
            ...(pendingPayment.metadata as Record<string, unknown> || {}),
            error: data.transaction?.message || "Payment failed",
          },
        },
      });
      if (failure.state === "retryable-error") {
        console.error(
          "[Airtel Webhook] Failed to persist terminal failure:",
          failure.error,
        );
        return new Response(
          JSON.stringify({ error: "Payment status update failed" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
    } else {
      // NON-TERMINAL status (Airtel 'TA' = ambiguous/re-query, 'TIP' = in
      // progress, or unknown): leave the row 'pending'. Marking it 'failed' here
      // would let the top-of-handler idempotency guard swallow a later real 'TS'
      // success — money collected, invoice never credited. The reconciliation
      // cron re-queries pending rows. Mirrors the M-Pesa default-to-pending path.
      console.log(
        `[Airtel Webhook] Non-terminal status '${status}' — leaving payment ${pendingPayment.id} pending for reconciliation`,
      );
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: JSON_HEADERS,
    });
  } catch (error) {
    console.error("Airtel Webhook Error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: JSON_HEADERS,
    });
  }
};

// Only bind the HTTP listener when run as the function entrypoint. Importing
// reconcileSubscription in tests must not bind 0.0.0.0:8000: sibling test
// imports otherwise collide on that port, and restricted sandboxes reject it.
if (import.meta.main) {
  serve((req) => handleAirtelWebhook(req));
}

// Reconcile an owner-subscription payment (subscription_payments). Only real
// columns are written (no metadata / student_id / payment_allocations on the
// subscription flow). subscription_invoices is a full-payment model, so the
// linked invoice is marked paid on success rather than incrementally credited.
export async function reconcileSubscription(
  supabase: any,
  pendingSub: {
    id: string;
    invoice_id: string | null;
    amount: DecimalMoneyString;
    tenant_id: string;
  },
  status: string | undefined,
  callbackAmount: unknown,
  _message: string | undefined,
  providerReference?: string,
  settlementClient: MobileMoneySettlementClient = supabase,
): Promise<AirtelSubscriptionReconciliation> {
  if (status === "SUCCESS" || status === "TS") {
    const providerAmount = canonicalAuthenticatedProviderAmount(callbackAmount);
    if (!providerAmount || !providerReference?.trim()) return "retryable";

    // Claim the payment and mark its invoice paid in one database transaction.
    // A failed/missing invoice aborts the statement, leaving the payment pending.
    const completed = await settleMobileMoneySubscriptionPayment(
      settlementClient,
      {
        paymentId: pendingSub.id,
        tenantId: pendingSub.tenant_id,
        providerAmount,
        providerCurrency: "KES",
        providerReference,
        provider: "airtel",
        processedAt: new Date().toISOString(),
      },
    );

    if (completed.state === "retryable-error") {
      console.error(
        "[Airtel Webhook] Atomic subscription settlement failed for",
        pendingSub.id,
        completed.error,
      );
      return "retryable";
    }
    return completed.state === "settled" || completed.state === "quarantined"
      ? completed.state
      : "retryable";
  } else if (["TF", "FAILED"].includes(String(status).toUpperCase())) {
    const failure = await transitionPaymentState(supabase, {
      table: "subscription_payments",
      id: pendingSub.id,
      tenantId: pendingSub.tenant_id,
      fromStatus: "pending",
      paymentReference: providerReference,
      paymentMethod: "airtel_money",
      values: {
        status: "failed",
        processed_at: new Date().toISOString(),
      },
    });
    if (failure.state === "retryable-error") {
      console.error(
        "[Airtel Webhook] Subscription terminal-status write failed:",
        failure.error,
      );
      return "retryable";
    }
    return failure.state === "updated" ? "failed" : "retryable";
  } else {
    // NON-TERMINAL status (Airtel 'TA' = ambiguous/re-query, 'TIP' = in
    // progress): leave the row 'pending'. Marking it 'failed' here would let the
    // top-of-handler idempotency guard swallow a later real 'TS' success — money
    // collected, subscription invoice never marked paid. Parity with the
    // fee-payment path + MTN's reconcileSubscription.
    console.log(
      `[Airtel Webhook] Non-terminal subscription status '${status}' — leaving ${pendingSub.id} pending for reconciliation`,
    );
    return "pending";
  }
}
