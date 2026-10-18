import type { CanonicalStripeSettlementClient } from "../_shared/canonical-stripe-settlement.ts";
import {
  stripeAmountToDecimal,
  type StripeMinorUnitAmount,
} from "../_shared/stripe-amount.ts";
import {
  type DecimalMoneyString,
  providerInteger,
} from "../_shared/exact-money.ts";

// deno-lint-ignore no-explicit-any
export type StripeFinancialDb = { from(table: string): any };
export type StripeFinancialEffectClient = Pick<
  CanonicalStripeSettlementClient,
  "applyFinancialEffect"
>;

export type StripeFinancialDomain = "fee" | "subscription";

export type StripeFinancialTarget = {
  domain: StripeFinancialDomain;
  id: string;
  tenantId: string;
  amount: DecimalMoneyString;
  currency: string | null;
  status: string;
};

export type StripeFinancialEffectResult = {
  outcome: "applied" | "unchanged" | "quarantined";
  payment_status: string;
  invoice_status: string | null;
  original_amount: string;
  manual_refunded_amount: string;
  refunded_amount: string;
  disputed_amount: string;
  effective_reversal: string;
  payment_amount: string;
  invoice_amount_paid: string | null;
};

const EFFECT_RESULT_FIELDS = [
  "outcome",
  "payment_status",
  "invoice_status",
  "original_amount",
  "manual_refunded_amount",
  "refunded_amount",
  "disputed_amount",
  "effective_reversal",
  "payment_amount",
  "invoice_amount_paid",
] as const;

const INVOICE_STATUSES = new Set([
  "draft",
  "pending",
  "partial",
  "paid",
  "overdue",
  "cancelled",
  "refunded",
]);

function exactNonnegativeMoney(value: unknown): value is string {
  return typeof value === "string" &&
    /^(?:0|[1-9]\d*)\.\d{2}$/.test(value);
}

function decodeStripeFinancialEffectResult(
  value: unknown,
  paymentId: string,
  domain: StripeFinancialDomain,
  sourceStatus: string,
): StripeFinancialEffectResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(
      `atomic Stripe financial effect returned no state for ${paymentId}`,
    );
  }
  const row = value as Record<string, unknown>;
  const fields = Object.keys(row).sort();
  const expected = [...EFFECT_RESULT_FIELDS].sort();
  if (
    fields.length !== expected.length ||
    fields.some((field, index) => field !== expected[index])
  ) {
    throw new Error("atomic Stripe financial effect returned invalid fields");
  }
  if (
    !new Set(["applied", "unchanged", "quarantined"]).has(String(row.outcome))
  ) {
    throw new Error("atomic Stripe financial effect returned invalid outcome");
  }
  if (typeof row.payment_status !== "string") {
    throw new Error(
      "atomic Stripe financial effect returned invalid payment status",
    );
  }
  if (
    row.invoice_status !== null &&
    (typeof row.invoice_status !== "string" ||
      !INVOICE_STATUSES.has(row.invoice_status))
  ) {
    throw new Error(
      "atomic Stripe financial effect returned invalid invoice status",
    );
  }
  for (
    const field of [
      "original_amount",
      "manual_refunded_amount",
      "refunded_amount",
      "disputed_amount",
      "effective_reversal",
      "payment_amount",
    ] as const
  ) {
    if (!exactNonnegativeMoney(row[field])) {
      throw new Error(
        `atomic Stripe financial effect returned invalid ${field}`,
      );
    }
  }
  if (
    row.invoice_amount_paid !== null &&
    !exactNonnegativeMoney(row.invoice_amount_paid)
  ) {
    throw new Error(
      "atomic Stripe financial effect returned invalid invoice_amount_paid",
    );
  }
  const original = BigInt(String(row.original_amount).replace(".", ""));
  const manual = BigInt(String(row.manual_refunded_amount).replace(".", ""));
  const refunded = BigInt(String(row.refunded_amount).replace(".", ""));
  const disputed = BigInt(String(row.disputed_amount).replace(".", ""));
  const effective = BigInt(String(row.effective_reversal).replace(".", ""));
  const paymentAmount = BigInt(String(row.payment_amount).replace(".", ""));
  const combined = manual + refunded + disputed;
  const expectedEffective = combined < original ? combined : original;
  if (
    manual > original || refunded > original || disputed > original ||
    combined > original ||
    effective !== expectedEffective || paymentAmount !== original - effective
  ) {
    throw new Error(
      "atomic Stripe financial effect returned invalid money relationship",
    );
  }
  const expectedStatus = manual + refunded >= original
    ? "refunded"
    : effective >= original && disputed > 0n
    ? "disputed"
    : domain === "subscription" && sourceStatus === "refund_required"
    ? "refund_required"
    : "completed";
  if (row.payment_status !== expectedStatus) {
    throw new Error(
      "atomic Stripe financial effect returned invalid payment status",
    );
  }
  const invoiceIsNull = row.invoice_status === null;
  const invoiceAmountIsNull = row.invoice_amount_paid === null;
  if (
    (domain === "fee" &&
      (invoiceIsNull !== invoiceAmountIsNull ||
        (row.outcome === "quarantined" && !invoiceIsNull) ||
        (row.outcome !== "quarantined" && invoiceIsNull))) ||
    (domain === "subscription" &&
      (!invoiceAmountIsNull || row.outcome === "quarantined" ||
        (sourceStatus !== "refund_required" && invoiceIsNull)))
  ) {
    throw new Error(
      "atomic Stripe financial effect returned invalid invoice state",
    );
  }
  return row as StripeFinancialEffectResult;
}

type RefundLike = {
  id?: unknown;
  amount?: unknown;
  currency?: unknown;
  status?: unknown;
  failure_reason?: unknown;
  charge?: unknown;
  payment_intent?: unknown;
};

type DisputeLike = {
  id?: unknown;
  amount?: unknown;
  currency?: unknown;
  status?: unknown;
  charge?: unknown;
  payment_intent?: unknown;
};

type ChargeLike = {
  id?: unknown;
  amount?: unknown;
  amount_captured?: unknown;
  currency?: unknown;
  payment_intent?: unknown;
};

export interface StripeLifecycleGateway {
  listChargeRefunds(
    chargeId: string,
    startingAfter?: string,
  ): Promise<{ data: RefundLike[]; hasMore: boolean }>;
  retrieveCharge(chargeId: string): Promise<ChargeLike>;
}

export type ActiveChargeRefundSnapshot = {
  minorAmount: StripeMinorUnitAmount;
  decimalAmount: string;
  currency: string;
};

// A provider-controlled history must not turn one signed webhook into an
// unbounded sequence of network reads or an unbounded in-memory identity set.
export const MAX_STRIPE_REFUND_PAGES = 100;
export const MAX_STRIPE_REFUNDS = 10_000;

export type StripeLifecycleResult =
  | "unrelated"
  | "handled-no-effect"
  | "handled-applied";

function expandedId(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;
  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id?: unknown }).id;
    return typeof id === "string" && id.length > 0 ? id : null;
  }
  return null;
}

function checkedMinorAmount(
  value: unknown,
  context: string,
): StripeMinorUnitAmount {
  const integer = providerInteger(value);
  if (integer === null) {
    throw new Error(`${context} must be a non-negative Stripe integer`);
  }
  return integer;
}

function checkedCurrency(value: unknown, context: string): string {
  if (typeof value !== "string" || !/^[a-zA-Z]{3}$/.test(value)) {
    throw new Error(`${context} has no valid currency`);
  }
  return value.toLowerCase();
}

const REFUND_STATUSES = new Set([
  "pending",
  "requires_action",
  "succeeded",
  "failed",
  "canceled",
]);
const DISPUTE_STATUSES = new Set([
  "lost",
  "needs_response",
  "under_review",
  "warning_closed",
  "warning_needs_response",
  "warning_under_review",
  "won",
]);

function checkedProviderStatus(
  value: unknown,
  allowed: ReadonlySet<string>,
  context: string,
): string {
  if (typeof value !== "string" || !allowed.has(value)) {
    throw new Error(`${context} has an invalid provider status`);
  }
  return value;
}

async function readTableTarget(
  db: StripeFinancialDb,
  table: "payments" | "subscription_payments",
  paymentIntentId: string,
): Promise<StripeFinancialTarget | null> {
  const columns = table === "payments"
    ? "id, tenant_id, amount, currency, status"
    : "id, tenant_id, amount, currency, status";
  const { data, error } = await db
    .from(table)
    .select(columns)
    .eq("payment_reference", paymentIntentId)
    .eq("payment_method", table === "payments" ? "stripe" : "card")
    .maybeSingle();
  if (error) {
    throw new Error(
      `${table} Stripe financial lookup failed for ${paymentIntentId}: ${
        (error as { message?: string }).message ?? "unknown"
      }`,
    );
  }
  if (!data) return null;
  if (typeof data.tenant_id !== "string" || !data.tenant_id) {
    throw new Error(`${table} Stripe financial row has no tenant`);
  }
  const status = typeof data.status === "string" ? data.status : "";
  const allowed = table === "payments"
    ? new Set(["completed", "refunded", "disputed"])
    : new Set(["completed", "refunded", "refund_required", "disputed"]);
  if (!allowed.has(status)) {
    throw new Error(
      `Stripe financial event arrived before local settlement for ${paymentIntentId}`,
    );
  }
  return {
    domain: table === "payments" ? "fee" : "subscription",
    id: String(data.id),
    tenantId: data.tenant_id,
    amount: data.amount,
    currency: typeof data.currency === "string" ? data.currency : null,
    status,
  };
}

export async function resolveStripeFinancialTarget(
  db: StripeFinancialDb,
  paymentIntentId: string,
): Promise<StripeFinancialTarget | null> {
  const fee = await readTableTarget(db, "payments", paymentIntentId);
  const subscription = await readTableTarget(
    db,
    "subscription_payments",
    paymentIntentId,
  );
  const candidates = [fee, subscription].filter(
    (target): target is StripeFinancialTarget => target !== null,
  );
  if (candidates.length > 1) {
    throw new Error(
      `Stripe provider reference ${paymentIntentId} is ambiguous across financial domains`,
    );
  }
  return candidates[0] ?? null;
}

export async function applyStripeFinancialEffect(
  client: StripeFinancialEffectClient,
  input: {
    target: StripeFinancialTarget;
    eventId: string;
    effectType: "refund" | "refund_failure" | "dispute";
    effectId: string;
    originalAmount: string;
    refundedAmount: string | null;
    disputeAmount: string | null;
    providerCurrency: string;
    providerLivemode: boolean;
    providerSource: "platform" | "tenant";
    providerStatus: string | null;
    failureReason?: string | null;
  },
): Promise<StripeFinancialEffectResult> {
  const expectedSource = input.target.domain === "fee" ? "tenant" : "platform";
  if (
    input.providerSource !== expectedSource ||
    typeof input.providerLivemode !== "boolean" ||
    !/^[A-Z]{3}$/.test(input.providerCurrency)
  ) {
    throw new Error("Stripe financial effect provenance is invalid");
  }
  const data = await client.applyFinancialEffect({
    payment_domain: input.target.domain,
    payment_id: input.target.id,
    tenant_id: input.target.tenantId,
    event_id: input.eventId,
    effect_type: input.effectType,
    effect_id: input.effectId,
    original_amount: input.originalAmount,
    refunded_amount: input.refundedAmount,
    dispute_amount: input.disputeAmount,
    provider_currency: input.providerCurrency,
    provider_livemode: input.providerLivemode,
    provider_source: input.providerSource,
    provider_status: input.providerStatus,
    failure_reason: input.failureReason ?? null,
  });
  return decodeStripeFinancialEffectResult(
    data,
    input.target.id,
    input.target.domain,
    input.target.status,
  );
}

export async function activeStripeChargeRefundSnapshot(
  gateway: StripeLifecycleGateway,
  chargeId: string,
  fallbackCurrency: string,
): Promise<ActiveChargeRefundSnapshot> {
  let startingAfter: string | undefined;
  let currency = fallbackCurrency.toLowerCase();
  let total = 0;
  const seenPageEnds = new Set<string>();
  const seenRefundIds = new Set<string>();
  let pageCount = 0;

  while (true) {
    const page = await gateway.listChargeRefunds(chargeId, startingAfter);
    pageCount += 1;
    if (pageCount > MAX_STRIPE_REFUND_PAGES) {
      throw new Error(`Stripe charge ${chargeId} refund page ceiling exceeded`);
    }
    if (
      !page || typeof page !== "object" || Array.isArray(page) ||
      Object.keys(page).sort().join(",") !== "data,hasMore" ||
      !Array.isArray(page.data) || typeof page.hasMore !== "boolean"
    ) {
      throw new Error(`Stripe charge ${chargeId} refund page was malformed`);
    }
    for (const refund of page.data) {
      const refundId = expandedId(refund.id);
      if (!refundId || seenRefundIds.has(refundId)) {
        throw new Error(`Stripe charge ${chargeId} refund identity repeated`);
      }
      if (seenRefundIds.size >= MAX_STRIPE_REFUNDS) {
        throw new Error(
          `Stripe charge ${chargeId} refund identity ceiling exceeded`,
        );
      }
      seenRefundIds.add(refundId);
      const status = checkedProviderStatus(
        refund.status,
        REFUND_STATUSES,
        `Stripe refund ${refundId}`,
      );
      const refundCurrency = checkedCurrency(
        refund.currency,
        `Stripe refund ${refundId}`,
      );
      if (currency && refundCurrency !== currency) {
        throw new Error(
          `Stripe charge ${chargeId} has mixed refund currencies`,
        );
      }
      currency = refundCurrency;
      if (status === "failed" || status === "canceled") continue;
      const amount = checkedMinorAmount(
        refund.amount,
        `Stripe refund ${refundId}`,
      );
      if (!Number.isSafeInteger(total + amount)) {
        throw new Error(`Stripe charge ${chargeId} refund total is unsafe`);
      }
      total += amount;
    }
    if (!page.hasMore) break;
    const lastId = expandedId(page.data.at(-1)?.id);
    if (!lastId || seenPageEnds.has(lastId)) {
      throw new Error(`Stripe charge ${chargeId} refund pagination stalled`);
    }
    seenPageEnds.add(lastId);
    startingAfter = lastId;
  }

  return {
    minorAmount: checkedMinorAmount(total, `Stripe charge ${chargeId} total`),
    decimalAmount: stripeAmountToDecimal(total, currency),
    currency,
  };
}

async function chargeForIntent(
  gateway: StripeLifecycleGateway,
  chargeId: string,
  paymentIntentId: string,
): Promise<ChargeLike> {
  const charge = await gateway.retrieveCharge(chargeId);
  const chargeIntentId = paymentIntentForRetrievedCharge(charge, chargeId);
  if (chargeIntentId !== paymentIntentId) {
    throw new Error(
      `Stripe charge ${chargeId} does not match its local payment`,
    );
  }
  return charge;
}

function paymentIntentForRetrievedCharge(
  charge: ChargeLike,
  chargeId: string,
): string {
  if (expandedId(charge.id) !== chargeId) {
    throw new Error(`Stripe charge ${chargeId} returned a different identity`);
  }
  const chargeIntentId = expandedId(charge.payment_intent);
  if (!chargeIntentId) {
    throw new Error(`Stripe charge ${chargeId} has no PaymentIntent`);
  }
  return chargeIntentId;
}

function originalAmountForTarget(
  target: StripeFinancialTarget,
  charge: ChargeLike | null,
): string {
  if (!charge) throw new Error("Stripe charge is required");
  const currency = checkedCurrency(charge.currency, "Stripe charge");
  if (target.currency && target.currency.toLowerCase() !== currency) {
    throw new Error(`Stripe ${target.domain} charge currency mismatch`);
  }
  const amount = checkedMinorAmount(
    typeof charge.amount_captured === "number"
      ? charge.amount_captured
      : charge.amount,
    "Stripe charge capture",
  );
  return stripeAmountToDecimal(amount, currency);
}

function requireTargetCurrency(
  target: StripeFinancialTarget,
  providerCurrency: string,
): void {
  const localCurrency = (target.currency ??
    (target.domain === "fee" ? "KES" : "USD")).toLowerCase();
  if (localCurrency !== providerCurrency.toLowerCase()) {
    throw new Error(
      `Stripe ${providerCurrency.toUpperCase()} effect cannot change ${localCurrency.toUpperCase()} ${target.domain} ledgers`,
    );
  }
}

export function disputeTargetMinorAmount(
  eventType: string,
  providerStatus: string,
  value: unknown,
): StripeMinorUnitAmount {
  const disputedMinorAmount = checkedMinorAmount(
    value,
    "Stripe dispute amount",
  );
  if (eventType === "charge.dispute.funds_reinstated") {
    return checkedMinorAmount(0, "Stripe reinstatement amount");
  }
  if (eventType === "charge.dispute.funds_withdrawn") {
    return disputedMinorAmount;
  }
  if (providerStatus === "won" || providerStatus === "warning_closed") {
    return checkedMinorAmount(0, "Stripe won-dispute amount");
  }
  if (providerStatus.startsWith("warning_")) {
    return checkedMinorAmount(0, "Stripe warning-dispute amount");
  }
  return disputedMinorAmount;
}

async function processRefundFailure(
  db: StripeFinancialDb,
  effectClient: StripeFinancialEffectClient,
  gateway: StripeLifecycleGateway,
  refund: RefundLike,
  eventId: string,
  providerLivemode: boolean,
  providerSource: "platform" | "tenant",
): Promise<StripeLifecycleResult> {
  const providerStatus = checkedProviderStatus(
    refund.status,
    new Set(["failed", "canceled"]),
    "Stripe restorative refund event",
  );
  const refundId = expandedId(refund.id);
  const chargeId = expandedId(refund.charge);
  if (!refundId || !chargeId) {
    throw new Error("restorative Stripe charge refund has no refund/charge id");
  }

  let paymentIntentId = expandedId(refund.payment_intent);
  let charge: ChargeLike | null = null;
  if (!paymentIntentId) {
    charge = await gateway.retrieveCharge(chargeId);
    paymentIntentId = paymentIntentForRetrievedCharge(charge, chargeId);
  }
  if (!paymentIntentId) {
    throw new Error(
      `restorative Stripe refund ${refundId} has no PaymentIntent`,
    );
  }

  const target = await resolveStripeFinancialTarget(db, paymentIntentId);
  if (!target) {
    throw new Error(
      `restorative Stripe refund ${refundId} has no local financial target`,
    );
  }
  if (!charge) {
    charge = await chargeForIntent(gateway, chargeId, paymentIntentId);
  }
  const currency = checkedCurrency(
    refund.currency,
    `Stripe refund ${refundId}`,
  );
  requireTargetCurrency(target, currency);
  const refundSnapshot = await activeStripeChargeRefundSnapshot(
    gateway,
    chargeId,
    currency,
  );
  await applyStripeFinancialEffect(effectClient, {
    target,
    eventId,
    effectType: "refund_failure",
    effectId: refundId,
    originalAmount: originalAmountForTarget(target, charge),
    refundedAmount: refundSnapshot.decimalAmount,
    disputeAmount: null,
    providerCurrency: currency.toUpperCase(),
    providerLivemode,
    providerSource,
    providerStatus,
    failureReason: typeof refund.failure_reason === "string"
      ? refund.failure_reason
      : null,
  });
  return "handled-applied";
}

async function processDispute(
  db: StripeFinancialDb,
  effectClient: StripeFinancialEffectClient,
  gateway: StripeLifecycleGateway,
  eventType: string,
  dispute: DisputeLike,
  eventId: string,
  providerLivemode: boolean,
  providerSource: "platform" | "tenant",
): Promise<StripeLifecycleResult> {
  const disputeId = expandedId(dispute.id);
  const chargeId = expandedId(dispute.charge);
  if (!disputeId || !chargeId) {
    throw new Error("Stripe dispute has no dispute/charge id");
  }

  let paymentIntentId = expandedId(dispute.payment_intent);
  let charge: ChargeLike | null = null;
  if (!paymentIntentId) {
    charge = await gateway.retrieveCharge(chargeId);
    paymentIntentId = paymentIntentForRetrievedCharge(charge, chargeId);
  }
  if (!paymentIntentId) {
    throw new Error(`Stripe dispute ${disputeId} has no PaymentIntent`);
  }

  const target = await resolveStripeFinancialTarget(db, paymentIntentId);
  if (!target) {
    throw new Error(
      `Stripe dispute ${disputeId} has no local financial target`,
    );
  }
  if (!charge) {
    charge = await chargeForIntent(gateway, chargeId, paymentIntentId);
  }

  const status = checkedProviderStatus(
    dispute.status,
    DISPUTE_STATUSES,
    `Stripe dispute ${disputeId}`,
  );
  const currency = checkedCurrency(
    dispute.currency,
    `Stripe dispute ${disputeId}`,
  );
  const amount = checkedMinorAmount(
    dispute.amount,
    `Stripe dispute ${disputeId}`,
  );
  requireTargetCurrency(target, currency);
  const targetMinor = disputeTargetMinorAmount(eventType, status, amount);
  await applyStripeFinancialEffect(effectClient, {
    target,
    eventId,
    effectType: "dispute",
    effectId: disputeId,
    originalAmount: originalAmountForTarget(target, charge),
    refundedAmount: null,
    disputeAmount: stripeAmountToDecimal(targetMinor, currency),
    providerCurrency: currency.toUpperCase(),
    providerLivemode,
    providerSource,
    providerStatus: status,
  });
  return "handled-applied";
}

/**
 * Dispatch the exact lifecycle event set for the webhook's pinned Stripe API
 * version (2023-10-16). Charge-backed asynchronous refund failures arrive as
 * charge.refund.updated with Refund.status='failed'; refund.failed is an Acacia
 * 2024-10-28 event and is deliberately not relied upon here.
 */
export async function processStripeFinancialLifecycleEvent(
  db: StripeFinancialDb,
  gateway: StripeLifecycleGateway,
  event: {
    id: string;
    type: string;
    livemode: boolean;
    data: { object: unknown };
  },
  effectClient: StripeFinancialEffectClient =
    db as unknown as StripeFinancialEffectClient,
  verifiedSource: "platform" | "tenant" = "platform",
): Promise<StripeLifecycleResult> {
  if (
    !event || typeof event.id !== "string" || !event.id ||
    typeof event.type !== "string" || typeof event.livemode !== "boolean" ||
    !event.data ||
    typeof event.data !== "object" || Array.isArray(event.data) ||
    !("object" in event.data)
  ) {
    throw new Error("Stripe financial lifecycle event was malformed");
  }
  switch (event.type) {
    case "charge.refund.updated": {
      const refund = event.data.object as RefundLike;
      const status = checkedProviderStatus(
        refund?.status,
        REFUND_STATUSES,
        "Stripe refund event",
      );
      if (status !== "failed" && status !== "canceled") {
        return "handled-no-effect";
      }
      return await processRefundFailure(
        db,
        effectClient,
        gateway,
        refund,
        event.id,
        event.livemode,
        verifiedSource,
      );
    }
    case "charge.dispute.created":
    case "charge.dispute.updated":
    case "charge.dispute.closed":
    case "charge.dispute.funds_withdrawn":
    case "charge.dispute.funds_reinstated":
      return await processDispute(
        db,
        effectClient,
        gateway,
        event.type,
        event.data.object as DisputeLike,
        event.id,
        event.livemode,
        verifiedSource,
      );
    default:
      return "unrelated";
  }
}
