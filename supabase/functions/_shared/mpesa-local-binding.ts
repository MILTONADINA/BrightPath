/**
 * Bind a provider-confirmed M-Pesa callback to the STORED local payment
 * (INV-SEC-036).
 *
 * The Daraja re-query (mpesa-stk-query.ts) proves the provider knows the
 * CheckoutRequestID and its result code, but its documented answer carries no
 * amount, account or receipt. Everything else in the callback is therefore
 * unauthenticated, so before ANY write the callback is compared with what this
 * system stored when the payment was initiated:
 *
 *  - the row is found by the confirmed CheckoutRequestID (the reference) and
 *    must belong to exactly one tenant AND exactly one of the two payment
 *    tables: a reference present in both is ambiguous, so the amount could be
 *    checked against one row and settled on the other (retryable, no verdict);
 *  - its currency must be exactly KES (a NULL currency is refused);
 *  - for a success callback, the callback amount must equal the stored amount
 *    exactly. A mismatch is rejected, never "quarantined" from here, so a
 *    forged amount cannot push a pending payment out of `pending`.
 *
 * A reference matching more than one stored row (payment_reference is unique
 * only per tenant) is a tenant-less mismatch: no credit, durable record.
 *
 * No row is a valid outcome ("none"): the existing settlement path keeps its
 * own handling (retryable for success, logged for failures).
 */
import {
  authenticatedAmountVerdict,
  canonicalAuthenticatedProviderAmount,
} from "./mobile-money-payment-state.ts";

export interface BindingFacts {
  readonly checkoutRequestId: string;
  readonly resultCode: number;
  /** Canonical callback amount; null when the callback carried none. */
  readonly amount: string | null;
}

interface PaymentRow {
  readonly tenant_id?: unknown;
  readonly amount?: unknown;
  readonly currency?: unknown;
}

interface LookupQuery extends
  PromiseLike<{
    data: PaymentRow[] | null;
    error: { message?: string } | null;
  }> {
  eq(column: string, value: unknown): LookupQuery;
  limit(count: number): LookupQuery;
}

export interface BindingClient {
  from(table: string): { select(columns: string): LookupQuery };
}

export type LocalBinding =
  | {
    readonly kind: "bound";
    readonly flow: "fee" | "subscription" | "none";
    readonly tenantId: string | null;
    /**
     * Canonical amount of the STORED row (null when there is no row). Settle
     * replays with this, never with the callback's own amount.
     */
    readonly storedAmount: string | null;
  }
  | {
    readonly kind: "mismatch";
    readonly reason: string;
    readonly tenantId: string | null;
  };

/** The lookup itself failed or was ambiguous: retryable, never a verdict. */
export class MpesaLocalLookupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MpesaLocalLookupError";
  }
}

const AMBIGUOUS = Symbol("ambiguous");

async function findRow(
  db: BindingClient,
  table: "payments" | "subscription_payments",
  checkoutRequestId: string,
): Promise<PaymentRow | null | typeof AMBIGUOUS> {
  const { data, error } = await db
    .from(table)
    .select("tenant_id, amount, currency")
    .eq("payment_reference", checkoutRequestId)
    .eq("payment_method", "mpesa")
    .limit(2);
  if (error) {
    throw new MpesaLocalLookupError(
      `${table} binding lookup failed: ${error.message ?? "unknown"}`,
    );
  }
  // payment_reference is unique only per tenant, and the callback names no
  // tenant. A duplicate can never be resolved by a retry, so it is a
  // deterministic mismatch (no credit, durable record) rather than a retryable
  // error that would loop forever.
  if ((data?.length ?? 0) > 1) return AMBIGUOUS;
  return data?.[0] ?? null;
}

function compare(
  row: PaymentRow,
  facts: BindingFacts,
): { readonly reason: string } | null {
  // Round 20: a NULL/absent stored currency is refused, never defaulted to
  // KES. M-Pesa settles in KES only, so a row that does not say KES is not
  // provably the payment this callback pays.
  if (row.currency !== "KES") {
    return { reason: "local payment currency is not KES" };
  }
  // A success callback without a usable amount never reaches settlement
  // (processCallback records the anomaly and retries), so only a PRESENT
  // amount can disagree here.
  if (facts.resultCode === 0 && facts.amount !== null) {
    if (authenticatedAmountVerdict(row.amount, facts.amount) !== "match") {
      return { reason: "callback amount differs from the local payment" };
    }
  }
  return null;
}

/** A tenant id only when it is a non-empty string; `""`, null and others are unowned. */
export function nonEmptyTenantId(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

export async function bindCallbackToLocalPayment(
  db: BindingClient,
  facts: BindingFacts,
): Promise<LocalBinding> {
  const fee = await findRow(db, "payments", facts.checkoutRequestId);
  const subscription = await findRow(
    db,
    "subscription_payments",
    facts.checkoutRequestId,
  );
  if (fee === AMBIGUOUS || subscription === AMBIGUOUS) {
    return {
      kind: "mismatch",
      reason: "reference matches more than one stored payment",
      tenantId: null,
    };
  }
  if (fee && subscription) {
    return {
      kind: "mismatch",
      reason: "reference matches both payments and subscription_payments",
      tenantId: null,
    };
  }
  const row = fee ?? subscription;
  if (!row) {
    return { kind: "bound", flow: "none", tenantId: null, storedAmount: null };
  }
  const tenantId = nonEmptyTenantId(row.tenant_id);
  if (!tenantId) {
    return {
      kind: "mismatch",
      reason: "local payment has no tenant",
      tenantId: null,
    };
  }
  const problem = compare(row, facts);
  if (problem) return { kind: "mismatch", reason: problem.reason, tenantId };
  return {
    kind: "bound",
    flow: fee ? "fee" : "subscription",
    tenantId,
    storedAmount: canonicalAuthenticatedProviderAmount(row.amount),
  };
}
