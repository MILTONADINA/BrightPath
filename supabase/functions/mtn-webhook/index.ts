import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { persistMtnPaymentNotification } from "./payment-notification.ts";
import { isCreditedFeeSettlement } from "./notification-eligibility.ts";
import {
  type MobileMoneyNotificationPayment,
  notificationFailureStatus,
  paymentNotificationId,
} from "../_shared/mobile-money-payment-notification.ts";
import {
  canonicalAuthenticatedProviderAmount,
  transitionPaymentState,
} from "../_shared/mobile-money-payment-state.ts";
import {
  type MobileMoneySettlementClient,
  settleMobileMoneyFeePayment,
  settleMobileMoneySubscriptionPayment,
} from "../_shared/mobile-money-settlement.ts";
import { createCanonicalMobileMoneySettlementClient } from "../_shared/canonical-mobile-money-settlement.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";
import {
  decodeMtnAuthoritativeStatus,
  type MtnAuthoritativeStatus,
  queryAuthoritativeMtnStatus,
} from "./provider-status.ts";

// Webhooks are server-to-server — no CORS headers are needed or sent.
const JSON_HEADERS = { "Content-Type": "application/json" };

interface MTNCallback {
  referenceId?: string;
  externalId?: string;
  status: string;
  reason?: string;
  financialTransactionId?: string;
  amount?: unknown;
}

interface MtnCorrelation {
  __providerCorrelation: true;
  provider: "mtn";
  tenantId: string;
  paymentTable: "payments" | "subscription_payments";
  paymentId: string;
}

function validMtnCorrelation(value: unknown): value is MtnCorrelation {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  const keys = Object.keys(row).sort();
  const expected = [
    "__providerCorrelation",
    "paymentId",
    "paymentTable",
    "provider",
    "tenantId",
  ].sort();
  return keys.length === expected.length &&
    keys.every((key, index) => key === expected[index]) &&
    row.__providerCorrelation === true && row.provider === "mtn" &&
    typeof row.tenantId === "string" && typeof row.paymentId === "string" &&
    (row.paymentTable === "payments" ||
      row.paymentTable === "subscription_payments");
}

export interface MtnWebhookDependencies {
  supabase?: any;
  settlementClient?: MobileMoneySettlementClient;
  verifyProviderStatus?: (
    referenceId: string,
  ) => Promise<MtnAuthoritativeStatus>;
}

export type MtnSubscriptionReconciliation =
  | "settled"
  | "quarantined"
  | "failed"
  | "pending"
  | "retryable";

function subscriptionReconciliationResponse(
  result: Exclude<MtnSubscriptionReconciliation, "retryable">,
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
  const result = await persistMtnPaymentNotification(supabase, payment);
  const failureStatus = notificationFailureStatus(result);
  if (failureStatus === null) return null;

  console.error(
    "[MTN Webhook] Payment notification persistence failed:",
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

export const handleMtnWebhook = async (
  req: Request,
  dependencies: MtnWebhookDependencies = {},
) => {
  // MTN documents PUT callbacks and recommends allowing PUT and POST.
  if (req.method !== "POST" && req.method !== "PUT") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: JSON_HEADERS,
    });
  }

  try {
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

    const callback: MTNCallback = await req.json();
    const referenceId = callback.referenceId || callback.externalId;

    if (!referenceId) {
      return new Response(JSON.stringify({ message: "Missing reference ID" }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }

    // INV-TENANCY-007: resolve one globally unique server-authored provenance
    // record before reading either money ledger. Never search service-role data
    // across all tenants using only MTN's reference string.
    const { data: correlationRow, error: correlationError } = await supabase
      .from("idempotency_keys")
      .select("tenant_id, response")
      .eq("key", `provider-correlation:mtn:${referenceId}`)
      .maybeSingle();
    const correlation = correlationRow?.response;
    if (
      correlationError || !validMtnCorrelation(correlation) ||
      correlationRow.tenant_id !== correlation.tenantId
    ) {
      console.error(
        "[MTN Webhook] Missing or invalid callback provenance:",
        referenceId,
        correlationError,
      );
      return new Response(
        JSON.stringify({ error: "MTN callback correlation is unavailable" }),
        { status: 503, headers: JSON_HEADERS },
      );
    }

    // MTN does not send an application-defined shared secret. Authenticate the
    // event by re-reading this exact X-Reference-Id through server-held MoMo
    // credentials and use only that authoritative provider state below.
    let data: MtnAuthoritativeStatus;
    try {
      const rawStatus = await (dependencies.verifyProviderStatus
        ? dependencies.verifyProviderStatus(referenceId)
        : queryAuthoritativeMtnStatus(referenceId, {
          MTN_SUBSCRIPTION_KEY: Deno.env.get("MTN_SUBSCRIPTION_KEY"),
          MTN_API_USER: Deno.env.get("MTN_API_USER"),
          MTN_API_KEY: Deno.env.get("MTN_API_KEY"),
          MTN_ENVIRONMENT: Deno.env.get("MTN_ENVIRONMENT"),
        }));
      const decoded = decodeMtnAuthoritativeStatus(rawStatus, referenceId);
      if (!decoded) {
        throw new Error("MTN status response was malformed");
      }
      data = decoded;
    } catch (error) {
      console.error("[MTN Webhook] Authoritative status query failed:", error);
      return new Response(
        JSON.stringify({ error: "MTN payment status could not be verified" }),
        { status: 503, headers: JSON_HEADERS },
      );
    }
    const status = data.status;

    // This endpoint reconciles BOTH the student-fee `payments` table (created
    // by the backend /finance gateway path) and the owner-subscription
    // `subscription_payments` table (created by initiate-mtn-payment). The
    // provider reference is globally unique, so we check the student-fee table
    // first and fall back to the subscription table.

    // --- Idempotency check (both tables) ---
    // If this transaction is already terminal, return 200 immediately.
    const { data: existingPayment, error: existingPaymentError } =
      correlation.paymentTable === "payments"
        ? await supabase
          .from("payments")
          .select(
            "id, status, amount, currency, student_id, guardian_id, processed_by, tenant_id, invoice_id, metadata",
          )
          .eq("id", correlation.paymentId)
          .eq("tenant_id", correlation.tenantId)
          .eq("payment_reference", referenceId)
          .eq("payment_method", "mtn")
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
            "id, status, amount, currency, invoice_id, tenant_id, payment_reference",
          )
          .eq("id", correlation.paymentId)
          .eq("tenant_id", correlation.tenantId)
          .eq("payment_reference", referenceId)
          .eq("payment_method", "mtn_mobile_money")
          .in("status", ["completed", "failed", "refund_required"])
          .maybeSingle()
        : { data: null, error: null };
    if (existingSubError) {
      throw new Error(
        `Subscription payment idempotency lookup failed: ${existingSubError.message}`,
      );
    }

    if (existingPayment && status === "SUCCESSFUL") {
      const providerAmount = canonicalAuthenticatedProviderAmount(data.amount);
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
        providerCurrency: data.currency!,
        providerReference: referenceId,
        provider: "mtn",
        metadata: {
          ...(existingPayment.metadata as Record<string, unknown> || {}),
          financialTransactionId: data.financialTransactionId,
          transactionDate: processedAt,
          receipt_notification_id: await paymentNotificationId(
            "mtn",
            existingPayment.id,
          ),
          receipt_provider: "mtn",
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

    if (existingSub && status === "SUCCESSFUL") {
      const result = await reconcileSubscription(
        supabase,
        existingSub,
        status,
        data.amount,
        data.currency!,
        data.reason,
        referenceId,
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
        "[MTN Webhook] Already processed:",
        referenceId,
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
            "id, payment_reference, status, metadata, invoice_id, amount, currency, student_id, guardian_id, processed_by, tenant_id",
          )
          .eq("id", correlation.paymentId)
          .eq("tenant_id", correlation.tenantId)
          .eq("payment_reference", referenceId)
          .eq("payment_method", "mtn")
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
            "id, payment_reference, status, invoice_id, amount, currency, tenant_id",
          )
          .eq("id", correlation.paymentId)
          .eq("tenant_id", correlation.tenantId)
          .eq("payment_reference", referenceId)
          .eq("payment_method", "mtn_mobile_money")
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
        data.amount,
        data.currency ?? "UGX",
        data.reason,
        referenceId,
        settlementClient,
      );
      if (reconciled === "retryable") {
        // The canonical backend transaction failed and PostgreSQL rolled every
        // write back. Return 5xx so MTN retries the still-pending hand-off.
        return new Response(
          JSON.stringify({ error: "Subscription invoice update failed" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      return subscriptionReconciliationResponse(reconciled);
    }

    if (!pendingPayment) {
      if (status === "SUCCESSFUL") {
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

    if (status === "SUCCESSFUL") {
      // --- Amount validation ---
      // Exact minor-unit equality is mandatory. Missing, malformed, or even
      // one-cent-different provider amounts are quarantined for review.
      const callbackAmount = data.amount;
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
        "mtn",
        pendingPayment.id,
      );
      const settlement = await settleMobileMoneyFeePayment(settlementClient, {
        paymentId: pendingPayment.id,
        tenantId: pendingPayment.tenant_id,
        providerAmount,
        providerCurrency: data.currency!,
        providerReference: referenceId,
        provider: "mtn",
        metadata: {
          ...(pendingPayment.metadata as Record<string, unknown> || {}),
          financialTransactionId: data.financialTransactionId,
          transactionDate,
          receipt_notification_id: receiptNotificationId,
          receipt_provider: "mtn",
        },
        processedAt: transactionDate,
      });

      if (settlement.state === "retryable-error") {
        console.error(
          "[MTN Webhook] Atomic fee settlement failed:",
          settlement.error,
        );
        return new Response(
          JSON.stringify({ error: "Payment settlement failed" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      if (settlement.state === "quarantined") {
        // The provider receipt is terminal, but no invoice was credited.
        // A success notification would falsely claim that allocation occurred.
        return new Response(
          JSON.stringify({ success: true, needs_review: true }),
          { status: 200, headers: JSON_HEADERS },
        );
      }

      // A clean 'unchanged' result does not prove which terminal substate won
      // the row lock. Only the canonical 'settled' outcome may publish a fee
      // receipt; quarantined cash is terminal provider truth without a credit.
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
    } else if (["FAILED", "REJECTED"].includes(String(status).toUpperCase())) {
      // Mark payment as failed (only if still pending — optimistic lock)
      const failure = await transitionPaymentState(supabase, {
        table: "payments",
        id: pendingPayment.id,
        tenantId: pendingPayment.tenant_id,
        fromStatus: "pending",
        paymentReference: referenceId,
        paymentMethod: "mtn",
        values: {
          status: "failed",
          metadata: {
            ...(pendingPayment.metadata as Record<string, unknown> || {}),
            error: data.reason || "Payment failed",
          },
        },
      });
      if (failure.state === "retryable-error") {
        console.error(
          "[MTN Webhook] Failed to persist terminal failure:",
          failure.error,
        );
        return new Response(
          JSON.stringify({ error: "Payment status update failed" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
    } else {
      // NON-TERMINAL status (MTN 'PENDING'/'TIMEOUT' — re-query, may still
      // settle): leave the row 'pending'. Marking it 'failed' would let the
      // idempotency guard swallow a later 'SUCCESSFUL' callback — money
      // collected, invoice never credited. The reconciliation cron re-queries
      // pending rows. Mirrors the M-Pesa default-to-pending path.
      console.log(
        `[MTN Webhook] Non-terminal status '${status}' — leaving payment ${pendingPayment.id} pending for reconciliation`,
      );
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: JSON_HEADERS,
    });
  } catch (error) {
    console.error("MTN Webhook Error:", error);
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
  serve((req) => handleMtnWebhook(req));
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
  status: string,
  callbackAmount: unknown,
  providerCurrency: string,
  _reason: string | undefined,
  providerReference?: string,
  settlementClient: MobileMoneySettlementClient = supabase,
): Promise<MtnSubscriptionReconciliation> {
  if (status === "SUCCESSFUL") {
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
        providerCurrency,
        providerReference,
        provider: "mtn",
        processedAt: new Date().toISOString(),
      },
    );

    if (completed.state === "retryable-error") {
      console.error(
        "[MTN Webhook] Atomic subscription settlement failed for",
        pendingSub.id,
        completed.error,
      );
      return "retryable";
    }
    return completed.state === "settled" || completed.state === "quarantined"
      ? completed.state
      : "retryable";
  } else if (["FAILED", "REJECTED"].includes(String(status).toUpperCase())) {
    const failure = await transitionPaymentState(supabase, {
      table: "subscription_payments",
      id: pendingSub.id,
      tenantId: pendingSub.tenant_id,
      fromStatus: "pending",
      paymentReference: providerReference,
      paymentMethod: "mtn_mobile_money",
      values: {
        status: "failed",
        processed_at: new Date().toISOString(),
      },
    });
    if (failure.state === "retryable-error") {
      console.error(
        "[MTN Webhook] Subscription terminal-status write failed:",
        failure.error,
      );
      return "retryable";
    }
    return failure.state === "updated" ? "failed" : "retryable";
  } else {
    // Non-terminal (PENDING/TIMEOUT) — leave pending so a later SUCCESSFUL
    // callback still settles the subscription (parity with the fee-payment path).
    console.log(
      `[MTN Webhook] Non-terminal subscription status '${status}' — leaving ${pendingSub.id} pending`,
    );
    return "pending";
  }
}
