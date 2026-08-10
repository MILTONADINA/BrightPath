import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildMtnPaymentNotification } from "./payment-notification.ts";
import { timingSafeEqual } from "../_shared/constant-time.ts";
import {
  hasAuthenticatedAmountMismatch,
  quarantineAuthenticatedAmountMismatch,
  transitionPaymentState,
} from "../_shared/mobile-money-payment-state.ts";
import {
  settleMobileMoneyFeePayment,
  settleMobileMoneySubscriptionPayment,
} from "../_shared/mobile-money-settlement.ts";

// Webhooks are server-to-server — no CORS headers are needed or sent.
const JSON_HEADERS = { "Content-Type": "application/json" };

interface MTNCallback {
  referenceId?: string;
  externalId?: string;
  status: string;
  reason?: string;
  financialTransactionId?: string;
  amount?: number | string;
}

const handleMtnWebhook = async (req: Request) => {
  // Webhooks accept POST only — no OPTIONS preflight needed.
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: JSON_HEADERS,
    });
  }

  try {
    // --- Webhook secret validation ---
    // MTN sends a pre-shared token in the Authorization or X-Callback-Token header.
    // Reject requests without a valid token to prevent spoofed callbacks.
    const webhookSecret = Deno.env.get("MTN_WEBHOOK_SECRET");
    if (webhookSecret) {
      const authHeader = req.headers.get("authorization") ||
        req.headers.get("x-callback-token") || "";
      const token = authHeader.replace(/^Bearer\s+/i, "");
      if (!timingSafeEqual(token, webhookSecret)) {
        console.warn("[MTN Webhook] REJECTED — invalid webhook secret");
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 401,
          headers: JSON_HEADERS,
        });
      }
    } else {
      console.error(
        "[MTN Webhook] MTN_WEBHOOK_SECRET not configured — rejecting all requests",
      );
      return new Response(
        JSON.stringify({ error: "Webhook secret not configured" }),
        {
          status: 503,
          headers: JSON_HEADERS,
        },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const data: MTNCallback = await req.json();
    const referenceId = data.referenceId || data.externalId;
    const status = data.status;

    if (!referenceId) {
      return new Response(JSON.stringify({ message: "Missing reference ID" }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }

    // This endpoint reconciles BOTH the student-fee `payments` table (created
    // by the backend /finance gateway path) and the owner-subscription
    // `subscription_payments` table (created by initiate-mtn-payment). The
    // provider reference is globally unique, so we check the student-fee table
    // first and fall back to the subscription table.

    // --- Idempotency check (both tables) ---
    // If this transaction is already terminal, return 200 immediately.
    const { data: existingPayment, error: existingPaymentError } =
      await supabase
        .from("payments")
        .select("id, status")
        .eq("payment_reference", referenceId)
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
        .eq("payment_reference", referenceId)
        .in("status", ["completed", "failed", "refund_required"])
        .maybeSingle();
    if (existingSubError) {
      throw new Error(
        `Subscription payment idempotency lookup failed: ${existingSubError.message}`,
      );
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
    const { data: pendingPayment, error: pendingPaymentError } = await supabase
      .from("payments")
      .select(
        "id, payment_reference, status, metadata, invoice_id, amount, student_id, tenant_id",
      )
      .eq("payment_reference", referenceId)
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
        .eq("payment_reference", referenceId)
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
        data.amount,
        data.reason,
        data.financialTransactionId,
      );
      if (!reconciled) {
        // The transactional settlement RPC failed and PostgreSQL rolled every
        // write back. Return 5xx so MTN retries the still-pending hand-off.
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
      // Return 200
      return new Response(JSON.stringify({ message: "Payment not found" }), {
        status: 200,
        headers: JSON_HEADERS,
      });
    }

    if (status === "SUCCESSFUL") {
      // --- Amount validation ---
      // Verify the callback amount matches the pending payment amount (within 0.01 tolerance).
      const callbackAmount = data.amount;
      if (
        hasAuthenticatedAmountMismatch(pendingPayment.amount, callbackAmount)
      ) {
        console.error(
          "[MTN Webhook] Amount mismatch! Expected:",
          pendingPayment.amount,
          "Received:",
          callbackAmount,
          "RefId:",
          referenceId,
        );
        const mismatch = await quarantineAuthenticatedAmountMismatch(supabase, {
          table: "payments",
          paymentId: pendingPayment.id,
          tenantId: pendingPayment.tenant_id,
          invoiceId: pendingPayment.invoice_id,
          provider: "mtn",
          eventReference: referenceId,
          providerReference: data.financialTransactionId,
          expectedAmount: pendingPayment.amount,
          callbackAmount,
          existingMetadata: pendingPayment.metadata as
            | Record<string, unknown>
            | null,
        });
        if (mismatch.state === "retryable-error") {
          console.error(
            "[MTN Webhook] Failed to persist amount mismatch:",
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
      const settlement = await settleMobileMoneyFeePayment(supabase, {
        paymentId: pendingPayment.id,
        tenantId: pendingPayment.tenant_id,
        metadata: {
          ...(pendingPayment.metadata as Record<string, unknown> || {}),
          financialTransactionId: data.financialTransactionId,
          transactionDate,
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

      // A clean 'unchanged' result means another callback won the pending-row
      // lock and committed the whole transaction. It is safe to acknowledge.
      if (settlement.state === "unchanged") {
        console.info(
          "[MTN Webhook] Concurrent processing detected for:",
          referenceId,
        );
        return new Response(JSON.stringify({ message: "Already processed" }), {
          status: 200,
          headers: JSON_HEADERS,
        });
      }

      // Create notification (best-effort side-channel — NEVER affects the
      // payment 200). The notifications.recipient_id FK references
      // public_users(id) == students.profile_id, NOT the students.id record
      // PK held in pendingPayment.student_id. Resolve profile_id first and
      // skip silently when the student has no linked user identity. The
      // insert error is checked and logged so a swallowed FK/NOT-NULL
      // violation can no longer pass for success (R32-02/04).
      if (pendingPayment.student_id) {
        try {
          const { data: student } = await supabase
            .from("students")
            .select("profile_id")
            .eq("id", pendingPayment.student_id)
            .maybeSingle();

          if (student?.profile_id) {
            const { error: notifError } = await supabase
              .from("notifications")
              .insert(buildMtnPaymentNotification(
                student.profile_id,
                pendingPayment.tenant_id,
                pendingPayment.amount,
                pendingPayment.id,
              ));
            if (notifError) {
              console.error(
                "[MTN Webhook] Payment notification insert failed:",
                notifError,
              );
            }
          }
        } catch (notifErr) {
          // Notification is non-critical; the payment is already credited.
          console.error(
            "[MTN Webhook] Payment notification error (ignored):",
            notifErr,
          );
        }
      }
    } else if (["FAILED", "REJECTED"].includes(String(status).toUpperCase())) {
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
  serve(handleMtnWebhook);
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
    amount: number;
    tenant_id: string;
  },
  status: string,
  callbackAmount: number | string | undefined,
  _reason: string | undefined,
  providerReference?: string,
): Promise<boolean> {
  if (status === "SUCCESSFUL") {
    // Amount validation (defence-in-depth).
    if (hasAuthenticatedAmountMismatch(pendingSub.amount, callbackAmount)) {
      console.error(
        "[MTN Webhook] Subscription amount mismatch! Expected:",
        pendingSub.amount,
        "Received:",
        callbackAmount,
      );
      const mismatch = await quarantineAuthenticatedAmountMismatch(supabase, {
        table: "subscription_payments",
        paymentId: pendingSub.id,
        tenantId: pendingSub.tenant_id,
        invoiceId: pendingSub.invoice_id,
        provider: "mtn",
        eventReference:
          (pendingSub as { payment_reference?: string }).payment_reference ??
            pendingSub.id,
        providerReference,
        expectedAmount: pendingSub.amount,
        callbackAmount,
      });
      if (mismatch.state === "retryable-error") {
        console.error(
          "[MTN Webhook] Subscription mismatch marker failed:",
          mismatch.error,
        );
        return false;
      }
      return true;
    }

    // Claim the payment and mark its invoice paid in one database transaction.
    // A failed/missing invoice aborts the statement, leaving the payment pending.
    const completed = await settleMobileMoneySubscriptionPayment(supabase, {
      paymentId: pendingSub.id,
      tenantId: pendingSub.tenant_id,
      processedAt: new Date().toISOString(),
    });

    if (completed.state === "retryable-error") {
      console.error(
        "[MTN Webhook] Atomic subscription settlement failed for",
        pendingSub.id,
        completed.error,
      );
      return false;
    }
  } else if (["FAILED", "REJECTED"].includes(String(status).toUpperCase())) {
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
        "[MTN Webhook] Subscription terminal-status write failed:",
        failure.error,
      );
      return false;
    }
  } else {
    // Non-terminal (PENDING/TIMEOUT) — leave pending so a later SUCCESSFUL
    // callback still settles the subscription (parity with the fee-payment path).
    console.log(
      `[MTN Webhook] Non-terminal subscription status '${status}' — leaving ${pendingSub.id} pending`,
    );
  }
  return true;
}
