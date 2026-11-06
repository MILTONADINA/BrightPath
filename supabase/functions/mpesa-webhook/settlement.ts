import {
  type MobileMoneySettlementClient,
  settleMobileMoneyFeePayment,
  settleMobileMoneySubscriptionPayment,
} from "../_shared/mobile-money-settlement.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";

// Fee and subscription settlement helpers (claim/idempotency semantics
// TIGHTENED on this branch: tenant-scoped lookups, and the receipt is stored
// only after settlement). Split from index.ts; index.ts re-exports the
// public names.

// ---------------------------------------------------------------------------
// Testable settlement seam (R8-14)
// ---------------------------------------------------------------------------
// The student-fee settlement must apply cash EXACTLY ONCE per real payment even
// when Safaricom retries / concurrently delivers the same STK callback. The
// row stays pending until the canonical backend transaction claims it, locks
// the invoice, and either credits it or quarantines late cash in one
// transaction; the receipt is stored only after that claim. Replays cannot
// repeat either outcome. This mirrors
// MTN/Airtel/Stripe and is extracted for focused unit tests.

/** Minimal pending-payment shape needed to claim + credit. */
export type PendingFeePayment = {
  id: string;
  status: string;
  tenant_id: string | null;
  invoice_id: string | null;
  amount: DecimalMoneyString | null;
  payment_reference?: string | null;
  receipt_number?: string | null;
  metadata?: Record<string, unknown> | null;
};

/** Narrow client surface the settlement helper depends on (real or fake). */
interface FeeSettlementWrite {
  eq(column: string, value: unknown): FeeSettlementWrite;
  is(column: string, value: null): FeeSettlementWrite;
  select(columns: string): FeeSettlementWrite;
  maybeSingle(): Promise<{ data: { id: string } | null; error: unknown }>;
}

interface FeeSettlementRead {
  eq(column: string, value: unknown): FeeSettlementRead;
  maybeSingle(): Promise<{ data: { status: string } | null; error: unknown }>;
}

export interface FeeSettlementClient extends MobileMoneySettlementClient {
  from(table: string): {
    update(values: Record<string, unknown>): FeeSettlementWrite;
    select(columns: string): FeeSettlementRead;
  };
}

/** Narrow client surface used to undo a completed claim after credit fails. */
export interface FeeClaimRevertClient {
  from(table: string): {
    update(values: Record<string, unknown>): {
      eq(column: string, value: unknown): {
        eq(column: string, value: unknown): {
          eq(
            column: string,
            value: unknown,
          ): PromiseLike<{ error: unknown }>;
        };
      };
    };
  };
}

/** Outcome of a settlement attempt — drives logging + the caller's no-op path. */
export type SettlementResult =
  | "claimed-and-credited"
  | "claimed"
  | "deferred-non-creditable"
  | "already-processed";

export type PendingSubscriptionPayment = {
  id: string;
  tenant_id: string;
  invoice_id: string | null;
  amount?: DecimalMoneyString | null;
  payment_reference?: string | null;
};

export type MpesaSubscriptionSettlement =
  | "settled"
  | "quarantined"
  | "updated"
  | "unchanged";

export class RetryableMpesaSettlementError extends Error {}

export function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return String(error);
}

/**
 * Confirm and settle an owner-subscription callback.
 *
 * Completed callbacks use the provider-neutral backend transaction so payment
 * and invoice lifecycle changes share one lock. Non-completed callbacks only
 * compare-and-set the payment row and never mutate the invoice.
 */
export async function settleSubscriptionPayment(
  client: { from(table: string): any },
  pending: PendingSubscriptionPayment,
  status: string,
  providerAmount: string | null,
  settlementClient: MobileMoneySettlementClient =
    client as unknown as MobileMoneySettlementClient,
  explicitReference?: string,
): Promise<MpesaSubscriptionSettlement> {
  // Same guard as the fee path: a row with no tenant is never settled.
  if (!pending.tenant_id) {
    throw new RetryableMpesaSettlementError(
      `subscription payment ${pending.id} has no tenant`,
    );
  }
  // No empty-string coercion: a payment with no reference cannot be matched.
  const providerReference = explicitReference ?? pending.payment_reference;
  if (!providerReference) {
    throw new RetryableMpesaSettlementError(
      `subscription payment ${pending.id} has no provider reference`,
    );
  }
  if (status === "completed") {
    if (!providerAmount) {
      throw new RetryableMpesaSettlementError(
        `subscription payment ${pending.id} has no exact provider amount`,
      );
    }
    const settlement = await settleMobileMoneySubscriptionPayment(
      settlementClient,
      {
        paymentId: pending.id,
        tenantId: pending.tenant_id,
        providerAmount,
        providerCurrency: "KES",
        providerReference,
        provider: "mpesa",
        processedAt: new Date().toISOString(),
      },
    );
    if (settlement.state === "retryable-error") {
      const detail = settlement.error instanceof Error
        ? settlement.error.message
        : typeof settlement.error === "object" &&
            settlement.error !== null &&
            "message" in settlement.error
        ? String(settlement.error.message)
        : String(settlement.error);
      throw new RetryableMpesaSettlementError(
        `subscription payment settlement failed for ${pending.id}: ${detail}`,
      );
    }
    if (settlement.state === "unchanged") {
      throw new RetryableMpesaSettlementError(
        `subscription payment ${pending.id} had no canonical settlement claim`,
      );
    }
    return settlement.state;
  }

  const { data: claimed, error: claimError } = await client
    .from("subscription_payments")
    .update({ status, processed_at: new Date().toISOString() })
    .eq("id", pending.id)
    .eq("tenant_id", pending.tenant_id)
    .eq("payment_reference", providerReference)
    .eq("payment_method", "mpesa")
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (claimError) {
    throw new RetryableMpesaSettlementError(
      `subscription_payments ${status}-flip failed for ${pending.id}: ${
        claimError.message ?? "unknown"
      }`,
    );
  }
  return claimed ? "updated" : "unchanged";
}

/**
 * Settle a still-pending fee payment exactly once. Successful callbacks use
 * one database transaction for the payment claim, terminal-invoice decision,
 * invoice credit, and allocation (the callback receipt is never written
 * before settlement; see storeProviderReceiptReference). Returns:
 *  - 'already-processed' only for a non-success state whose compare-and-set
 *    transitioned no row; captured-success replays require canonical proof;
 *  - 'deferred-non-creditable' when Daraja reports success without the
 *    CallbackMetadata needed to validate/credit it — the row stays pending for
 *    stale-payment reconciliation and the caller records a durable anomaly;
 *  - 'claimed' when this invocation won the claim but the payment is not a
 *    creditable completion (non-completed status / no invoice / no tenant);
 *  - 'claimed-and-credited' when this invocation won the transactional success
 *    path (late cash can instead be unlinked for review by that transaction).
 */
export async function settleFeePayment(
  client: FeeSettlementClient,
  pendingPayment: PendingFeePayment,
  status: string,
  /** Reference data only (INV-SEC-036): stored later, never read here. */
  _receiptNumber: string | undefined,
  isCreditableCompletion: boolean,
  providerAmount: string | null,
  settlementClient: MobileMoneySettlementClient =
    client as MobileMoneySettlementClient,
  explicitReference?: string,
): Promise<SettlementResult> {
  // ResultCode 0 without CallbackMetadata is not safe to settle: there is no
  // provider amount to validate and therefore no invoice credit can
  // follow. Crucially, do this BEFORE the pending->completed compare-and-set.
  // Leaving the row pending keeps it visible to stale-payment reconciliation;
  // the caller (index.ts) writes a checked, durable webhook_logs anomaly and
  // then answers 500 ("Retry settlement"), never an ACK, because an ACK may end
  // delivery and the retry schedule is not documented here.
  if (
    status === "completed" &&
    (!isCreditableCompletion || !providerAmount)
  ) {
    return "deferred-non-creditable";
  }

  if (!pendingPayment.tenant_id) {
    throw new RetryableMpesaSettlementError(
      `payment ${pendingPayment.id} has no tenant`,
    );
  }

  const providerReference = explicitReference ??
    pendingPayment.payment_reference;
  if (!providerReference) {
    throw new RetryableMpesaSettlementError(
      `payment ${pendingPayment.id} has no provider reference`,
    );
  }

  const processedAt = new Date().toISOString();

  if (status === "completed") {
    // The callback's MpesaReceiptNumber is NOT written to the row here: the
    // Daraja query returns no receipt, so nothing authenticates it, and a
    // pre-settlement write would leave a forged value on a pending row (and
    // could collide with the (tenant_id, receipt_number) unique index) if the
    // settlement then failed. After the claim it is stored as reference data
    // only (storeProviderReceiptReference); it never decides a credit.
    const priorMetadata =
      pendingPayment.metadata && !Array.isArray(pendingPayment.metadata)
        ? pendingPayment.metadata
        : {};
    let settlement: Awaited<ReturnType<typeof settleMobileMoneyFeePayment>>;
    try {
      settlement = await settleMobileMoneyFeePayment(settlementClient, {
        paymentId: pendingPayment.id,
        tenantId: pendingPayment.tenant_id,
        providerAmount,
        providerCurrency: "KES",
        providerReference,
        provider: "mpesa",
        metadata: priorMetadata,
        processedAt,
      });
    } catch (error) {
      throw new RetryableMpesaSettlementError(
        `atomic fee settlement failed for ${pendingPayment.id}: ${
          errorText(error)
        }`,
      );
    }
    if (settlement.state === "retryable-error") {
      throw new RetryableMpesaSettlementError(
        `atomic fee settlement failed for ${pendingPayment.id}: ${
          errorText(settlement.error)
        }`,
      );
    }
    if (settlement.state === "quarantined") {
      return "deferred-non-creditable";
    }
    if (settlement.state === "unchanged") {
      throw new RetryableMpesaSettlementError(
        `captured payment ${pendingPayment.id} had no canonical settlement claim`,
      );
    }
    return pendingPayment.invoice_id ? "claimed-and-credited" : "claimed";
  }

  const { data: claimedPayment, error: claimError } = await client
    .from("payments")
    .update({
      status,
      updated_at: processedAt,
    })
    .eq("id", pendingPayment.id)
    .eq("tenant_id", pendingPayment.tenant_id)
    .eq("payment_reference", providerReference)
    .eq("payment_method", "mpesa")
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (claimError) {
    throw new RetryableMpesaSettlementError(
      `payments ${status}-flip failed for ${pendingPayment.id}: ${
        claimError instanceof Error ? claimError.message : String(claimError)
      }`,
    );
  }

  // No row transitioned -> a concurrent/replayed callback already settled
  // this payment. Crediting here would double-count the invoice.
  if (!claimedPayment) {
    return "already-processed";
  }

  return "claimed";
}

/**
 * Re-arm reconciliation after the invoice credit RPC fails. Supabase writes
 * resolve with `{ error }`, so awaiting this update without inspecting the
 * result would silently leave the payment completed and suppress every retry.
 */
export async function revertClaimedFeePayment(
  client: FeeClaimRevertClient,
  paymentId: string,
  tenantId: string,
): Promise<void> {
  const { error } = await client
    .from("payments")
    .update({ status: "pending", updated_at: new Date().toISOString() })
    .eq("id", paymentId)
    .eq("tenant_id", tenantId)
    .eq("status", "completed");

  if (error) {
    throw new Error(
      `Payment claim revert failed for ${paymentId}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** Require the canonical locked relation/allocation proof for a cash replay. */
export async function confirmMpesaCapturedFeeReplay(
  settlementClient: MobileMoneySettlementClient,
  payment: {
    id: string;
    tenant_id: unknown;
    payment_reference?: unknown;
    metadata?: unknown;
  },
  providerAmount: string,
  explicitReference?: string,
): Promise<"settled" | "quarantined"> {
  const providerReference = explicitReference ??
    (typeof payment.payment_reference === "string"
      ? payment.payment_reference
      : undefined);
  if (!providerReference) {
    throw new RetryableMpesaSettlementError(
      `existing payment ${payment.id} has no provider reference`,
    );
  }
  if (typeof payment.tenant_id !== "string" || !payment.tenant_id) {
    throw new RetryableMpesaSettlementError(
      `existing payment ${payment.id} has no tenant`,
    );
  }
  const replay = await settleMobileMoneyFeePayment(settlementClient, {
    paymentId: payment.id,
    tenantId: payment.tenant_id,
    providerAmount,
    providerCurrency: "KES",
    providerReference,
    provider: "mpesa",
    metadata: payment.metadata && typeof payment.metadata === "object" &&
        !Array.isArray(payment.metadata)
      ? payment.metadata as Record<string, unknown>
      : {},
    processedAt: new Date().toISOString(),
  });
  if (replay.state === "settled" || replay.state === "quarantined") {
    return replay.state;
  }
  throw new RetryableMpesaSettlementError(
    `captured payment ${payment.id} had no canonical replay proof`,
  );
}

/**
 * Store the provider receipt as REFERENCE DATA after the claim (INV-SEC-036,
 * CTO ruling 2026-10-19 22:00). It is written only once the payment is
 * already completed by the re-query-gated settlement, for reconciliation and
 * display, and nothing reads it back as authority. Best effort by design: a
 * failed or colliding write (the (tenant_id, receipt_number) unique index) is
 * logged and never changes the settlement outcome or the HTTP answer.
 *
 * There is deliberately no "fill only if unset" replay heal: payments.receipt_number
 * is VARCHAR(100) NOT NULL and the backend mints a value at creation, so an
 * unset receipt can never be observed and such a write could not match a row.
 */
export async function storeProviderReceiptReference(
  client: Pick<FeeSettlementClient, "from">,
  payment: {
    id: string;
    tenant_id: string | null;
    /** Value read when the row was claimed: the compare-and-set guard. */
    receipt_number?: string | null;
  },
  receiptNumber: string | undefined,
): Promise<boolean> {
  if (!receiptNumber || !payment.tenant_id) return false;
  try {
    let update = client
      .from("payments")
      .update({
        receipt_number: receiptNumber,
        updated_at: new Date().toISOString(),
      })
      .eq("id", payment.id)
      .eq("tenant_id", payment.tenant_id)
      .eq("status", "completed");
    // First writer wins: a concurrent redelivery that already replaced the
    // receipt no longer matches, so it cannot overwrite it.
    if (typeof payment.receipt_number === "string") {
      update = update.eq("receipt_number", payment.receipt_number);
    }
    const { data, error } = await update
      .select("id")
      .maybeSingle();
    if (error || !data) {
      console.warn(
        "[M-Pesa Webhook] Provider receipt reference not stored for payment:",
        payment.id,
        error ? errorText(error) : "no completed row",
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn(
      "[M-Pesa Webhook] Provider receipt reference write failed for payment:",
      payment.id,
      errorText(error),
    );
    return false;
  }
}
