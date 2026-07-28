import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildMtnPaymentNotification } from "./payment-notification.ts";
import { timingSafeEqual } from "../_shared/constant-time.ts";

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
    // If this transaction was already processed (completed or failed), return 200 immediately.
    const { data: existingPayment } = await supabase
      .from("payments")
      .select("id, status")
      .eq("payment_reference", referenceId)
      .in("status", ["completed", "failed"])
      .maybeSingle();

    const { data: existingSub } = existingPayment
      ? { data: null }
      : await supabase
        .from("subscription_payments")
        .select("id, status")
        .eq("payment_reference", referenceId)
        .in("status", ["completed", "failed"])
        .maybeSingle();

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
    const { data: pendingPayment } = await supabase
      .from("payments")
      .select(
        "id, payment_reference, status, metadata, invoice_id, amount, student_id, tenant_id",
      )
      .eq("payment_reference", referenceId)
      .eq("status", "pending")
      .maybeSingle();

    // Fall back to a pending owner-subscription payment.
    const { data: pendingSub } = pendingPayment
      ? { data: null }
      : await supabase
        .from("subscription_payments")
        .select("id, payment_reference, status, invoice_id, amount, tenant_id")
        .eq("payment_reference", referenceId)
        .eq("status", "pending")
        .maybeSingle();

    if (!pendingPayment && pendingSub) {
      const reconciled = await reconcileSubscription(
        supabase,
        pendingSub,
        status,
        data.amount,
        data.reason,
      );
      if (!reconciled) {
        // A settlement write failed (the completed-flip itself, or the invoice
        // flip — in which case the payment was reverted to 'pending') — 5xx so
        // MTN retries and the hand-off re-drives cleanly.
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
      if (callbackAmount !== undefined && callbackAmount !== null) {
        if (Math.abs(Number(callbackAmount) - pendingPayment.amount) > 0.01) {
          console.error(
            "[MTN Webhook] Amount mismatch! Expected:",
            pendingPayment.amount,
            "Received:",
            callbackAmount,
            "RefId:",
            referenceId,
          );
          // Mark as failed due to amount mismatch — do not credit the invoice
          await supabase
            .from("payments")
            .update({
              status: "failed",
              metadata: {
                ...(pendingPayment.metadata as Record<string, unknown> || {}),
                error: "Amount mismatch",
                expected_amount: pendingPayment.amount,
                callback_amount: callbackAmount,
              },
            })
            .eq("id", pendingPayment.id);

          return new Response(JSON.stringify({ error: "Amount mismatch" }), {
            status: 200,
            headers: JSON_HEADERS,
          });
        }
      }

      // --- Atomic updates: payment status + invoice via service_role client ---
      // Update payment as completed (optimistic lock: only update if still pending)
      const { data: updatedPayment, error: updateError } = await supabase
        .from("payments")
        .update({
          status: "completed",
          metadata: {
            ...(pendingPayment.metadata as Record<string, unknown> || {}),
            financialTransactionId: data.financialTransactionId,
            transactionDate: new Date().toISOString(),
          },
        })
        .eq("id", pendingPayment.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      // If update returned nothing, another webhook already processed this payment
      if (!updatedPayment || updateError) {
        console.info(
          "[MTN Webhook] Concurrent processing detected for:",
          referenceId,
        );
        return new Response(JSON.stringify({ message: "Already processed" }), {
          status: 200,
          headers: JSON_HEADERS,
        });
      }

      // Allocate to invoice if applicable
      if (pendingPayment.invoice_id) {
        // Atomically credit the invoice (F-031): the DB-side increment in
        // credit_invoice_amount_paid avoids the read-then-write race where
        // two concurrent callbacks on the same invoice clobber each other.
        //
        // supabase-js .rpc RESOLVES (does NOT throw) on a DB error, so the
        // returned { error } MUST be inspected. Previously this ran unchecked
        // AFTER the pending->completed flip committed: a transient credit
        // failure left the payment 'completed' with the invoice permanently
        // uncredited — the top-of-handler idempotency guard then suppressed the
        // retry (sees 'completed') and the stale-payment cron never reconciled
        // it (scans status='pending'). Check + try/catch, and on failure REVERT
        // the flip to 'pending' and return 5xx so MTN RETRIES cleanly. The
        // allocation row is recorded only AFTER a confirmed credit, so a revert
        // leaves no orphan allocation.
        let creditFailed = false;
        try {
          const { error: creditError } = await supabase.rpc(
            "credit_invoice_amount_paid",
            {
              p_invoice_id: pendingPayment.invoice_id,
              p_tenant_id: pendingPayment.tenant_id,
              p_amount: pendingPayment.amount,
            },
          );
          if (creditError) {
            console.error(
              "[MTN Webhook] credit_invoice_amount_paid failed for payment",
              pendingPayment.id,
              creditError,
            );
            creditFailed = true;
          }
        } catch (creditErr) {
          console.error(
            "[MTN Webhook] credit_invoice_amount_paid threw for payment",
            pendingPayment.id,
            creditErr,
          );
          creditFailed = true;
        }

        if (creditFailed) {
          // Revert the just-committed flip (guarded by status='completed' so we
          // only undo THIS invocation's transition) and 5xx for a clean retry.
          await supabase
            .from("payments")
            .update({ status: "pending" })
            .eq("id", pendingPayment.id)
            .eq("status", "completed");

          return new Response(
            JSON.stringify({ error: "Invoice credit failed" }),
            { status: 500, headers: JSON_HEADERS },
          );
        }

        // Record the allocation only after the credit is confirmed.
        // tenant_id MUST be set: the service-role client bypasses RLS on insert,
        // but payment_allocations RLS reads `tenant_id = get_user_tenant_id()`, so
        // a NULL tenant_id yields a row no tenant user (or tenant-scoped Prisma
        // read) can ever see — an orphaned allocation off the tenant ledger.
        await supabase
          .from("payment_allocations")
          .insert({
            tenant_id: pendingPayment.tenant_id,
            payment_id: pendingPayment.id,
            invoice_id: pendingPayment.invoice_id,
            amount: pendingPayment.amount,
          }).select().maybeSingle();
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
      await supabase
        .from("payments")
        .update({
          status: "failed",
          metadata: {
            ...(pendingPayment.metadata as Record<string, unknown> || {}),
            error: data.reason || "Payment failed",
          },
        })
        .eq("id", pendingPayment.id)
        .eq("status", "pending");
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
): Promise<boolean> {
  if (status === "SUCCESSFUL") {
    // Amount validation (defence-in-depth).
    if (callbackAmount !== undefined && callbackAmount !== null) {
      if (Math.abs(Number(callbackAmount) - pendingSub.amount) > 0.01) {
        console.error(
          "[MTN Webhook] Subscription amount mismatch! Expected:",
          pendingSub.amount,
          "Received:",
          callbackAmount,
        );
        await supabase
          .from("subscription_payments")
          .update({ status: "failed", processed_at: new Date().toISOString() })
          .eq("id", pendingSub.id)
          .eq("status", "pending");
        return true;
      }
    }

    // Optimistic lock: only flip if still pending.
    const { data: updated, error: flipError } = await supabase
      .from("subscription_payments")
      .update({ status: "completed", processed_at: new Date().toISOString() })
      .eq("id", pendingSub.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (flipError) {
      // supabase-js RESOLVES with { error } and never throws, so an unchecked
      // failure here left `updated` null — indistinguishable from the benign
      // concurrent-replay case — and the handler answered 200 over an
      // UNPERSISTED 'completed': MTN stopped retrying, the row stayed
      // 'pending' forever, and the invoice was never marked paid (no
      // reconciliation cron covers this flow). Return false so the handler
      // 5xxes; MTN's retry then finds the row still 'pending' and re-drives
      // the whole hand-off cleanly (no double-apply — nothing was persisted).
      console.error(
        "[MTN Webhook] subscription_payments completed-flip failed for",
        pendingSub.id,
        flipError,
      );
      return false;
    }

    if (updated && pendingSub.invoice_id) {
      // R75: this invoice flip is the ONLY record that the tenant paid, and
      // subscription_invoices has NO reconciliation cron (only the 4 webhooks
      // touch it). supabase-js RESOLVES with { error } instead of throwing, so
      // an unchecked write left a paying tenant's invoice permanently unpaid ->
      // wrong dunning/suspension. Check it, and on failure REVERT the payments
      // flip and signal the caller to 5xx so MTN's retry re-drives the whole
      // hand-off (the top-of-handler guard sees 'pending' again).
      const { error: invoiceError } = await supabase
        .from("subscription_invoices")
        .update({ status: "paid", paid_at: new Date().toISOString() })
        .eq("id", pendingSub.invoice_id);
      if (invoiceError) {
        console.error(
          "[MTN Webhook] subscription_invoices paid-flip failed for invoice",
          pendingSub.invoice_id,
          invoiceError,
        );
        await supabase
          .from("subscription_payments")
          .update({ status: "pending" })
          .eq("id", pendingSub.id)
          .eq("status", "completed");
        return false;
      }
    }
  } else if (["FAILED", "REJECTED"].includes(String(status).toUpperCase())) {
    await supabase
      .from("subscription_payments")
      .update({ status: "failed", processed_at: new Date().toISOString() })
      .eq("id", pendingSub.id)
      .eq("status", "pending");
  } else {
    // Non-terminal (PENDING/TIMEOUT) — leave pending so a later SUCCESSFUL
    // callback still settles the subscription (parity with the fee-payment path).
    console.log(
      `[MTN Webhook] Non-terminal subscription status '${status}' — leaving ${pendingSub.id} pending`,
    );
  }
  return true;
}
