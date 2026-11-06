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
 * A reference matching more than one stored row is resolved ONLY by a
 * server-authored initiation identity, never by status: payment_reference is
 * unique per tenant only for `payments`, `subscription_payments` has just
 * (tenant_id, invoice_id, payment_reference), and a manual fee payment accepts
 * a caller-chosen reference AND status, so a planted `pending` row proves
 * nothing. The identity is (a) for a fee row, the provider-accepted
 * MerchantRequestID the initiator stored in the row's metadata, equal to the
 * callback's; (b) for a subscription row, the durable handoff alias written at
 * initiation that names that exact reservation id and tenant. Exactly one row
 * may carry it, otherwise the reference is a tenant-less mismatch (no credit,
 * durable record). The row's id is returned so every later read and write
 * dispatches on that exact row, never on a fresh reference lookup.
 *
 * No row is a valid outcome ("none"): the existing settlement path keeps its
 * own handling (retryable for success, logged for failures).
 */
import {
  authenticatedAmountVerdict,
  canonicalAuthenticatedProviderAmount,
} from "./mobile-money-payment-state.ts";
import { MPESA_HANDOFF_ALIAS_PROVIDER } from "./mpesa-reference-handoff.ts";

export interface BindingFacts {
  readonly checkoutRequestId: string;
  /** The callback's MerchantRequestID: half of the fee initiation identity. */
  readonly merchantRequestId?: string;
  readonly resultCode: number;
  /** Canonical callback amount; null when the callback carried none. */
  readonly amount: string | null;
}

interface PaymentRow {
  readonly id?: unknown;
  readonly tenant_id?: unknown;
  readonly amount?: unknown;
  readonly currency?: unknown;
  readonly status?: unknown;
  /** `payments` only: server-written at initiation. */
  readonly metadata?: unknown;
  /** webhook_logs alias rows only. */
  readonly provider?: unknown;
  readonly event_id?: unknown;
  readonly payload?: unknown;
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
    /** Id of the exact stored row the callback is bound to (null: no row). */
    readonly paymentId: string | null;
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

type Table = "payments" | "subscription_payments";

/** Probe size: two rows already prove the reference is shared. */
const PROBE_LIMIT = 2;
/**
 * Resolution scan size. A reference stored by this many rows or more cannot be
 * resolved safely (the genuine row might lie beyond the scan), so it is a
 * mismatch rather than a guess.
 */
export const RESOLUTION_SCAN_LIMIT = 50;

const COLUMNS: Record<Table, string> = {
  payments: "id, tenant_id, amount, currency, status, metadata",
  subscription_payments: "id, tenant_id, amount, currency, status",
};

async function lookup(
  db: BindingClient,
  table: Table,
  checkoutRequestId: string,
  limit: number,
): Promise<PaymentRow[]> {
  const { data, error } = await db
    .from(table)
    .select(COLUMNS[table])
    .eq("payment_reference", checkoutRequestId)
    .eq("payment_method", "mpesa")
    .limit(limit);
  if (error) {
    throw new MpesaLocalLookupError(
      `${table} binding lookup failed: ${error.message ?? "unknown"}`,
    );
  }
  return data ?? [];
}

/**
 * The reservation the durable handoff alias names for this CheckoutRequestID,
 * or null when there is no alias (or it is not one exact, well-formed row).
 */
async function aliasedReservation(
  db: BindingClient,
  checkoutRequestId: string,
): Promise<{ id: string; tenantId: string } | null> {
  const { data, error } = await db
    .from("webhook_logs")
    .select("provider, event_id, payload")
    .eq("provider", MPESA_HANDOFF_ALIAS_PROVIDER)
    .eq("event_id", checkoutRequestId)
    .limit(PROBE_LIMIT);
  if (error) {
    throw new MpesaLocalLookupError(
      `handoff alias lookup failed: ${error.message ?? "unknown"}`,
    );
  }
  if (data?.length !== 1) return null;
  const payload = data[0].payload;
  if (!payload || typeof payload !== "object") return null;
  const fields = payload as Record<string, unknown>;
  const id = fields.reservation_id;
  const tenantId = fields.tenant_id;
  return fields.checkout_request_id === checkoutRequestId &&
      typeof id === "string" && id && typeof tenantId === "string" && tenantId
    ? { id, tenantId }
    : null;
}

/**
 * The provider-accepted MerchantRequestID the initiator stored on a fee row.
 * Shared with the Daraja credential resolver (mpesa-query-credentials.ts), so
 * both pick the genuine row of a shared reference by the same rule.
 */
export function feeInitiationIdentityMatches(
  row: PaymentRow,
  merchantRequestId: string | undefined,
): boolean {
  if (!merchantRequestId) return false;
  const metadata = row.metadata;
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return false;
  }
  const stored = metadata as Record<string, unknown>;
  return stored.provider_outcome === "accepted" &&
    stored.merchant_request_id === merchantRequestId;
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
  const ref = facts.checkoutRequestId;
  const fees = await lookup(db, "payments", ref, PROBE_LIMIT);
  const subs = await lookup(db, "subscription_payments", ref, PROBE_LIMIT);
  let fee: PaymentRow | null = fees[0] ?? null;
  let subscription: PaymentRow | null = subs[0] ?? null;
  if (fees.length + subs.length > 1) {
    // payment_reference is NOT unique across tenants, and a manual payment
    // record may carry any reference and any status, so another tenant (or
    // the same tenant, on another invoice) can plant a row with a genuine
    // in-flight CheckoutRequestID. Status proves nothing; only the
    // server-authored initiation identity picks the genuine row.
    const allFees = await lookup(db, "payments", ref, RESOLUTION_SCAN_LIMIT);
    const allSubs = await lookup(
      db,
      "subscription_payments",
      ref,
      RESOLUTION_SCAN_LIMIT,
    );
    const ambiguous = (): LocalBinding => ({
      kind: "mismatch",
      reason: fees.length > 1 || subs.length > 1
        ? "reference matches more than one stored payment"
        : "reference matches both payments and subscription_payments",
      tenantId: null,
    });
    if (
      allFees.length >= RESOLUTION_SCAN_LIMIT ||
      allSubs.length >= RESOLUTION_SCAN_LIMIT
    ) return ambiguous();
    const alias = allSubs.length ? await aliasedReservation(db, ref) : null;
    const identified: Array<{ fee: boolean; row: PaymentRow }> = [
      ...allFees
        .filter((row) =>
          feeInitiationIdentityMatches(row, facts.merchantRequestId)
        )
        .map((row) => ({ fee: true, row })),
      ...allSubs
        .filter((row) =>
          alias !== null && row.id === alias.id &&
          row.tenant_id === alias.tenantId
        )
        .map((row) => ({ fee: false, row })),
    ];
    if (identified.length !== 1) return ambiguous();
    fee = identified[0].fee ? identified[0].row : null;
    subscription = identified[0].fee ? null : identified[0].row;
  }
  const row = fee ?? subscription;
  if (!row) {
    return {
      kind: "bound",
      flow: "none",
      tenantId: null,
      paymentId: null,
      storedAmount: null,
    };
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
  const paymentId = typeof row.id === "string" && row.id ? row.id : null;
  if (!paymentId) {
    return {
      kind: "mismatch",
      reason: "local payment has no id",
      tenantId,
    };
  }
  return {
    kind: "bound",
    flow: fee ? "fee" : "subscription",
    tenantId,
    paymentId,
    storedAmount: canonicalAuthenticatedProviderAmount(row.amount),
  };
}
