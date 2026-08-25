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
  hasAuthenticatedAmountMismatch,
  quarantineAuthenticatedAmountMismatch,
  transitionPaymentState,
} from "../_shared/mobile-money-payment-state.ts";
import { isCreditedFeePayment } from "../_shared/mobile-money-notification-eligibility.ts";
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

export interface AirtelWebhookDependencies {
  supabase?: any;
  webhookSecret?: string;
  settlementClient?: MobileMoneySettlementClient;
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

    const data: AirtelCallback = await req.json();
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

    // This endpoint reconciles BOTH the student-fee `payments` table (created
    // by the backend /finance gateway path) and the owner-subscription
    // `subscription_payments` table (created by initiate-airtel-payment). The
    // provider reference is globally unique, so we check the student-fee table
    // first and fall back to the subscription table.

    // --- Idempotency check (both tables) ---
    // If this transaction is already terminal, return 200 immediately.
    const { data: existingPayment, error: existingPaymentError } =
      await supabase
        .from("payments")
        .select(
          "id, status, amount, currency, student_id, guardian_id, processed_by, tenant_id, invoice_id, metadata",
        )
        .eq("payment_reference", transactionId)
        .eq("payment_method", "airtel")
        .in("status", ["completed", "failed"])
        .maybeSingle();
    if (existingPaymentError) {
      throw new Error(
        `Fee payment idempotency lookup failed: ${existingPaymentError.message}`,
      );
    }

    const { data: existingSub, error: existingSubError } = existingPayment
      ? { data: null, error: null }
      : await supabase
        .from("subscription_payments")
        .select("id, status")
        .eq("payment_reference", transactionId)
        .eq("payment_method", "airtel_money")
        .in("status", ["completed", "failed", "refund_required"])
        .maybeSingle();
    if (existingSubError) {
      throw new Error(
        `Subscription payment idempotency lookup failed: ${existingSubError.message}`,
      );
    }

    if (existingPayment || existingSub) {
      if (
        isCreditedFeePayment(existingPayment) &&
        (status === "SUCCESS" || status === "TS")
      ) {
        const notificationFailure = await persistNotificationOrRespond(
          supabase,
          existingPayment,
        );
        if (notificationFailure) return notificationFailure;
      }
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
    const { data: pendingPayment, error: pendingPaymentError } = await supabase
      .from("payments")
      .select(
        "id, payment_reference, status, metadata, invoice_id, amount, currency, student_id, guardian_id, processed_by, tenant_id",
      )
      .eq("payment_reference", transactionId)
      .eq("payment_method", "airtel")
      .eq("status", "pending")
      .maybeSingle();
    if (pendingPaymentError) {
      throw new Error(
        `Pending fee payment lookup failed: ${pendingPaymentError.message}`,
      );
    }

    // Fall back to a pending owner-subscription payment.
    const { data: pendingSub, error: pendingSubError } = pendingPayment
      ? { data: null, error: null }
      : await supabase
        .from("subscription_payments")
        .select("id, payment_reference, status, invoice_id, amount, tenant_id")
        .eq("payment_reference", transactionId)
        .eq("payment_method", "airtel_money")
        .eq("status", "pending")
        .maybeSingle();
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
        data.transaction?.airtel_money_id,
        settlementClient,
      );
      if (!reconciled) {
        // The canonical backend transaction failed and PostgreSQL rolled every
        // write back. Return 5xx so Airtel retries the still-pending hand-off.
        return new Response(
          JSON.stringify({ error: "Subscription invoice update failed" }),
          { status: 500, headers: JSON_HEADERS },
        );
      }
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: JSON_HEADERS,
      });
    }

    if (!pendingPayment) {
      console.warn(
        "[Airtel Webhook] No pending payment found for:",
        transactionId,
      );
      // Return 200 to acknowledge anyway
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
      if (
        hasAuthenticatedAmountMismatch(pendingPayment.amount, callbackAmount)
      ) {
        console.error(
          "[Airtel Webhook] Amount mismatch! Expected:",
          pendingPayment.amount,
          "Received:",
          callbackAmount,
          "TxnId:",
          transactionId,
        );
        const mismatch = await quarantineAuthenticatedAmountMismatch(supabase, {
          table: "payments",
          paymentId: pendingPayment.id,
          tenantId: pendingPayment.tenant_id,
          invoiceId: pendingPayment.invoice_id,
          provider: "airtel",
          eventReference: transactionId,
          providerReference: data.transaction?.airtel_money_id,
          expectedAmount: pendingPayment.amount,
          callbackAmount: callbackAmount!,
          existingMetadata: pendingPayment.metadata as
            | Record<string, unknown>
            | null,
        });
        if (mismatch.state === "retryable-error") {
          console.error(
            "[Airtel Webhook] Failed to persist amount mismatch:",
            mismatch.error,
          );
          return new Response(
            JSON.stringify({ error: "Amount mismatch update failed" }),
            { status: 500, headers: JSON_HEADERS },
          );
        }

        return new Response(JSON.stringify({ error: "Amount mismatch" }), {
          status: 200,
          headers: JSON_HEADERS,
        });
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

      let paymentForNotification = {
        ...pendingPayment,
        status: "completed",
      };
      // A clean 'unchanged' result means another callback won the pending-row
      // lock. Re-read its authoritative terminal substate: the winner may have
      // quarantined an amount mismatch, which must never emit a success receipt.
      if (settlement.state === "unchanged") {
        console.info(
          "[Airtel Webhook] Concurrent processing detected for:",
          transactionId,
        );
        const { data: settledPayment, error: settledPaymentError } =
          await supabase
            .from("payments")
            .select(
              "id, status, amount, currency, student_id, guardian_id, processed_by, tenant_id, invoice_id, metadata",
            )
            .eq("id", pendingPayment.id)
            .eq("tenant_id", pendingPayment.tenant_id)
            .maybeSingle();
        if (settledPaymentError) {
          return new Response(
            JSON.stringify({ error: "Payment reconciliation read failed" }),
            { status: 500, headers: JSON_HEADERS },
          );
        }
        if (!isCreditedFeePayment(settledPayment)) {
          return new Response(
            JSON.stringify({ message: "Already processed" }),
            { status: 200, headers: JSON_HEADERS },
          );
        }
        paymentForNotification = settledPayment;
      }

      if (isCreditedFeePayment(paymentForNotification)) {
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
): Promise<boolean> {
  if (status === "SUCCESS" || status === "TS") {
    // Amount validation (defence-in-depth).
    if (hasAuthenticatedAmountMismatch(pendingSub.amount, callbackAmount)) {
      console.error(
        "[Airtel Webhook] Subscription amount mismatch! Expected:",
        pendingSub.amount,
        "Received:",
        callbackAmount,
      );
      const mismatch = await quarantineAuthenticatedAmountMismatch(supabase, {
        table: "subscription_payments",
        paymentId: pendingSub.id,
        tenantId: pendingSub.tenant_id,
        invoiceId: pendingSub.invoice_id,
        provider: "airtel",
        eventReference:
          (pendingSub as { payment_reference?: string }).payment_reference ??
            pendingSub.id,
        providerReference,
        expectedAmount: pendingSub.amount,
        callbackAmount: callbackAmount!,
      });
      if (mismatch.state === "retryable-error") {
        console.error(
          "[Airtel Webhook] Subscription mismatch marker failed:",
          mismatch.error,
        );
        return false;
      }
      return true;
    }

    // Claim the payment and mark its invoice paid in one database transaction.
    // A failed/missing invoice aborts the statement, leaving the payment pending.
    const completed = await settleMobileMoneySubscriptionPayment(
      settlementClient,
      {
        paymentId: pendingSub.id,
        tenantId: pendingSub.tenant_id,
        processedAt: new Date().toISOString(),
      },
    );

    if (completed.state === "retryable-error") {
      console.error(
        "[Airtel Webhook] Atomic subscription settlement failed for",
        pendingSub.id,
        completed.error,
      );
      return false;
    }
  } else if (["TF", "FAILED"].includes(String(status).toUpperCase())) {
    const failure = await transitionPaymentState(supabase, {
      table: "subscription_payments",
      id: pendingSub.id,
      tenantId: pendingSub.tenant_id,
      fromStatus: "pending",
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
      return false;
    }
  } else {
    // NON-TERMINAL status (Airtel 'TA' = ambiguous/re-query, 'TIP' = in
    // progress): leave the row 'pending'. Marking it 'failed' here would let the
    // top-of-handler idempotency guard swallow a later real 'TS' success — money
    // collected, subscription invoice never marked paid. Parity with the
    // fee-payment path + MTN's reconcileSubscription.
    console.log(
      `[Airtel Webhook] Non-terminal subscription status '${status}' — leaving ${pendingSub.id} pending for reconciliation`,
    );
  }
  return true;
}
