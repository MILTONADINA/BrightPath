import type { DecimalMoneyString } from "../_shared/exact-money.ts";
import { isValidMpesaCallback, type MpesaCallback } from "./payload.ts";
import { RetryableMpesaSettlementError } from "./settlement.ts";

// Durable webhook_logs writers and the narrow Supabase surface they use.
// Split from index.ts; index.ts re-exports the public names.

/** The rows this handler reads; every column is validated where it is used. */
export interface WebhookDbRow {
  id: string;
  tenant_id: string;
  status: string;
  amount: DecimalMoneyString | null;
  currency: string | null;
  invoice_id: string | null;
  payment_reference: string;
  metadata: Record<string, unknown> | null;
  provider?: string;
  event_id?: string | null;
  payload?: unknown;
}
export interface WebhookDbError {
  message?: string;
  code?: string;
}
export type WebhookDbResult<T> = PromiseLike<{
  data: T | null;
  error: WebhookDbError | null;
}>;
/** Narrow fluent surface of the Supabase client used by this handler. */
export interface WebhookDbQuery extends WebhookDbResult<WebhookDbRow[]> {
  select(columns: string): WebhookDbQuery;
  eq(column: string, value: unknown): WebhookDbQuery;
  neq(column: string, value: unknown): WebhookDbQuery;
  limit(count: number): WebhookDbQuery;
  maybeSingle(): WebhookDbResult<WebhookDbRow>;
}
export interface WebhookDb {
  from(table: string): {
    select(columns: string): WebhookDbQuery;
    update(values: Record<string, unknown>): WebhookDbQuery;
    insert(row: Record<string, unknown>): WebhookDbResult<null>;
  };
}

export async function logCallback(
  supabase: Pick<WebhookDb, "from">,
  callback: MpesaCallback,
  sourceIP: string,
  /**
   * Tenant of the stored payment the confirmed callback was bound to. It is
   * passed in, never looked up here by the callback's own CheckoutRequestID.
   */
  tenantId: string | null,
) {
  const checkoutRequestId = callback.Body.stkCallback.CheckoutRequestID;

  if (!tenantId) {
    // webhook_logs.tenant_id is nullable. Persist the unmatched event for
    // investigation without attributing it to an arbitrary tenant.
    console.warn(
      "[M-Pesa Webhook] Cannot attribute callback — no stored payment tenant for CheckoutRequestID:",
      checkoutRequestId,
    );
  }

  // Log to webhook_logs (dedicated table with correct schema)
  const { error: insertError } = await supabase.from("webhook_logs").insert({
    tenant_id: tenantId,
    provider: "mpesa",
    event_type: "stk_callback",
    // A tenant-less record gets its own key: under the unique (provider,
    // event_id) index it must never pre-empt (23505, swallowed below) the
    // tenant-attributed record of the same CheckoutRequestID.
    event_id: tenantId ? checkoutRequestId : `unowned:${checkoutRequestId}`,
    payload: { ...callback, _meta: { sourceIP } },
    status: "received",
    processed_at: new Date().toISOString(),
  });
  if (insertError && insertError.code !== "23505") {
    throw new RetryableMpesaSettlementError(
      `webhook_logs insert failed for ${checkoutRequestId}: ${
        insertError.message ?? String(insertError)
      }`,
    );
  }
}

// Durable error record. Called from the top-level catch to guarantee a
// recoverable webhook_logs row on EVERY failure path — without this the
// callback is silently dropped (money received, invoice never credited) once
// we return ResultCode 0 and Safaricom may stop retrying.
//
// Returns TRUE only when the webhook_logs row is CONFIRMED persisted.
// supabase-js RESOLVES with { error } and never throws, so the insert result
// MUST be inspected — an unchecked insert here silently "succeeded" while the
// recovery row never existed, and the caller then ACKed ResultCode 0 over a
// permanently lost payment. The caller gates its ACK on this flag and returns
// a non-ACK (so Safaricom retries) when the durable record did not land.
//
// event_id is left null here to avoid colliding with the unique
// (provider, event_id) index when a success-path row may already exist; the
// CheckoutRequestID is still preserved in error_message and payload._meta so
// the row remains findable for reconciliation. Wrapped in its own try/catch so
// a logging failure can never escape the caller's catch.
export async function logError(
  supabase: Pick<WebhookDb, "from">,
  rawBody: unknown,
  sourceIP: string,
  error: unknown,
  /**
   * Tenant of the stored payment a confirmed callback was bound to, or null.
   * Never resolved here from the body's attacker-supplied CheckoutRequestID.
   */
  tenantId: string | null,
): Promise<boolean> {
  try {
    const checkoutRequestId = isValidMpesaCallback(rawBody)
      ? rawBody.Body.stkCallback.CheckoutRequestID
      : null;

    const errorMessage = error instanceof Error ? error.message : String(error);

    const { error: insertError } = await supabase.from("webhook_logs").insert({
      tenant_id: tenantId,
      provider: "mpesa",
      event_type: "stk_callback",
      event_id: null,
      // The body is kept only when the row is attributed to a stored payment's
      // tenant; a tenant-less record keeps the structural ids in _meta only.
      payload: {
        raw: tenantId ? (rawBody ?? null) : null,
        _meta: { sourceIP, checkoutRequestId },
      },
      status: "error",
      error_message: errorMessage,
      processed_at: new Date().toISOString(),
    });
    if (insertError) {
      console.error(
        "[M-Pesa Webhook] FAILED to persist error webhook_log:",
        insertError,
      );
      return false;
    }
    return true;
  } catch (logErr) {
    // Last-resort: never let logging failure mask the original error.
    console.error(
      "[M-Pesa Webhook] FAILED to persist error webhook_log:",
      logErr,
    );
    return false;
  }
}

// Durable record for a callback the provider did not (or could not) confirm,
// or that does not match the stored payment. Nothing here is authenticated, so
// the raw body is NEVER stored; only the structural facts (references and
// result code) that identify the event for reconciliation. `tenantId` is null
// unless it comes from the STORED payment row of a confirmed CheckoutRequestID
// (never from an unscoped lookup keyed on attacker-supplied input). Best
// effort: the caller's response does not depend on whether this lands.
export async function logUnverifiedCallback(
  supabase: Pick<WebhookDb, "from">,
  facts: {
    checkoutRequestId: string;
    merchantRequestId: string;
    resultCode: number;
  },
  sourceIP: string,
  outcome: string,
  detail: string,
  tenantId: string | null,
): Promise<boolean> {
  try {
    const { error } = await supabase.from("webhook_logs").insert({
      tenant_id: tenantId,
      provider: "mpesa",
      event_type: "stk_callback",
      // Deterministic per (outcome, tenant, CheckoutRequestID): a null-tenant
      // record must never pre-empt the tenant-attributed one. Safaricom retries
      // during a Daraja outage collide on the unique (provider, event_id)
      // index (23505) instead of accumulating rows. The prefix keeps it
      // disjoint from the success-path event_id (the bare CheckoutRequestID).
      event_id: tenantId
        ? `unverified:${outcome}:${tenantId}:${facts.checkoutRequestId}`
        : `unverified:${outcome}:${facts.checkoutRequestId}`,
      payload: {
        facts: {
          checkoutRequestId: facts.checkoutRequestId,
          merchantRequestId: facts.merchantRequestId,
          resultCode: facts.resultCode,
        },
        _meta: { sourceIP, outcome },
      },
      status: "error",
      error_message: `${outcome}: ${detail}`,
      processed_at: new Date().toISOString(),
    });
    if (error && error.code !== "23505") {
      console.error(
        "[M-Pesa Webhook] FAILED to persist unverified log:",
        error,
      );
      return false;
    }
    return true;
  } catch (logErr) {
    console.error("[M-Pesa Webhook] FAILED to persist unverified log:", logErr);
    return false;
  }
}
