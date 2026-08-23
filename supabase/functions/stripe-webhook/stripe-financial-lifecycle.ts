import { missingSettlementContract } from "../_shared/missing-database-contract.ts";
import { stripeAmountToDecimal } from "../_shared/stripe-amount.ts";

// deno-lint-ignore no-explicit-any
export type StripeFinancialDb = { from(table: string): any; rpc: any };

export type StripeFinancialDomain = "fee" | "subscription";

export type StripeFinancialTarget = {
  domain: StripeFinancialDomain;
  id: string;
  tenantId: string;
  amount: number | string;
  currency: string | null;
  status: string;
};

export type StripeFinancialRpcResult = {
  outcome: "applied" | "unchanged";
  payment_status: string;
  invoice_status: string | null;
  original_amount: string;
  refunded_amount: string;
  disputed_amount: string;
  effective_reversal: string;
  payment_amount: string;
  invoice_amount_paid: string | null;
};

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
  minorAmount: number;
  decimalAmount: string;
  currency: string;
};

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

function checkedMinorAmount(value: unknown, context: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${context} must be a non-negative Stripe integer`);
  }
  return value;
}

function checkedCurrency(value: unknown, context: string): string {
  if (typeof value !== "string" || !/^[a-zA-Z]{3}$/.test(value)) {
    throw new Error(`${context} has no valid currency`);
  }
  return value.toLowerCase();
}

function checkedStatus(value: unknown, context: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${context} has no provider status`);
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
  if (fee) return fee;
  return await readTableTarget(db, "subscription_payments", paymentIntentId);
}

export async function applyStripeFinancialRpc(
  db: StripeFinancialDb,
  input: {
    target: StripeFinancialTarget;
    eventId: string;
    effectType: "refund" | "refund_failure" | "dispute";
    effectId: string;
    originalAmount: string;
    refundedAmount: string | null;
    disputeAmount: string | null;
    providerStatus: string | null;
    failureReason?: string | null;
  },
): Promise<StripeFinancialRpcResult> {
  const { data, error } = await db.rpc("apply_stripe_financial_effect", {
    p_payment_domain: input.target.domain,
    p_payment_id: input.target.id,
    p_tenant_id: input.target.tenantId,
    p_event_id: input.eventId,
    p_effect_type: input.effectType,
    p_effect_id: input.effectId,
    p_original_amount: input.originalAmount,
    p_refunded_amount: input.refundedAmount,
    p_dispute_amount: input.disputeAmount,
    p_provider_status: input.providerStatus,
    p_failure_reason: input.failureReason ?? null,
  });
  if (error) {
    // Refunds and disputes are booked through this one atomic effect subledger;
    // there is deliberately no non-atomic fallback, because a partially applied
    // refund is worse than an unapplied one. When the RPC is absent from this
    // database the refusal stands, and now names the migration that would make
    // the ledger writable (INV-CONTRACT-008).
    throw missingSettlementContract(
      error,
      "apply_stripe_financial_effect",
      `${input.target.domain} payment ${input.target.id}`,
    ) ??
      new Error(
        `atomic Stripe financial effect failed for ${input.target.id}: ${
          (error as { message?: string }).message ?? String(error)
        }`,
      );
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(
      `atomic Stripe financial effect returned no state for ${input.target.id}`,
    );
  }
  return data as StripeFinancialRpcResult;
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

  while (true) {
    const page = await gateway.listChargeRefunds(chargeId, startingAfter);
    for (const refund of page.data) {
      const refundCurrency = checkedCurrency(
        refund.currency,
        `Stripe refund ${expandedId(refund.id) ?? "(unknown)"}`,
      );
      if (currency && refundCurrency !== currency) {
        throw new Error(
          `Stripe charge ${chargeId} has mixed refund currencies`,
        );
      }
      currency = refundCurrency;
      const status = typeof refund.status === "string" ? refund.status : "";
      if (status === "failed" || status === "canceled") continue;
      const amount = checkedMinorAmount(
        refund.amount,
        `Stripe refund ${expandedId(refund.id) ?? "(unknown)"}`,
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
    minorAmount: total,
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
  const chargeIntentId = expandedId(charge.payment_intent);
  if (chargeIntentId !== paymentIntentId) {
    throw new Error(
      `Stripe charge ${chargeId} does not match its local payment`,
    );
  }
  return charge;
}

function originalAmountForTarget(
  target: StripeFinancialTarget,
  charge: ChargeLike | null,
): string {
  if (target.domain === "fee") return String(target.amount);
  if (!charge) throw new Error("subscription Stripe charge is required");
  const currency = checkedCurrency(charge.currency, "Stripe charge");
  if (target.currency && target.currency.toLowerCase() !== currency) {
    throw new Error("Stripe subscription charge currency mismatch");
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
  disputedMinorAmount: number,
): number {
  if (eventType === "charge.dispute.funds_reinstated") return 0;
  if (eventType === "charge.dispute.funds_withdrawn") {
    return disputedMinorAmount;
  }
  if (providerStatus === "won" || providerStatus === "warning_closed") {
    return 0;
  }
  if (providerStatus.startsWith("warning_")) return 0;
  return disputedMinorAmount;
}

async function processRefundFailure(
  db: StripeFinancialDb,
  gateway: StripeLifecycleGateway,
  refund: RefundLike,
  eventId: string,
): Promise<StripeLifecycleResult> {
  const refundId = expandedId(refund.id);
  const chargeId = expandedId(refund.charge);
  if (!refundId || !chargeId) {
    throw new Error("failed Stripe charge refund has no refund/charge id");
  }

  let paymentIntentId = expandedId(refund.payment_intent);
  let charge: ChargeLike | null = null;
  if (!paymentIntentId) {
    charge = await gateway.retrieveCharge(chargeId);
    paymentIntentId = expandedId(charge.payment_intent);
  }
  if (!paymentIntentId) {
    throw new Error(`failed Stripe refund ${refundId} has no PaymentIntent`);
  }

  const target = await resolveStripeFinancialTarget(db, paymentIntentId);
  if (!target) {
    throw new Error(
      `failed Stripe refund ${refundId} has no local financial target`,
    );
  }
  if (target.domain === "subscription" && !charge) {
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
  await applyStripeFinancialRpc(db, {
    target,
    eventId,
    effectType: "refund_failure",
    effectId: refundId,
    originalAmount: originalAmountForTarget(target, charge),
    refundedAmount: refundSnapshot.decimalAmount,
    disputeAmount: null,
    providerStatus: "failed",
    failureReason: typeof refund.failure_reason === "string"
      ? refund.failure_reason
      : null,
  });
  return "handled-applied";
}

async function processDispute(
  db: StripeFinancialDb,
  gateway: StripeLifecycleGateway,
  eventType: string,
  dispute: DisputeLike,
  eventId: string,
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
    paymentIntentId = expandedId(charge.payment_intent);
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
  if (target.domain === "subscription" && !charge) {
    charge = await chargeForIntent(gateway, chargeId, paymentIntentId);
  }

  const status = checkedStatus(dispute.status, `Stripe dispute ${disputeId}`);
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
  await applyStripeFinancialRpc(db, {
    target,
    eventId,
    effectType: "dispute",
    effectId: disputeId,
    originalAmount: originalAmountForTarget(target, charge),
    refundedAmount: null,
    disputeAmount: stripeAmountToDecimal(targetMinor, currency),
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
  event: { id: string; type: string; data: { object: unknown } },
): Promise<StripeLifecycleResult> {
  switch (event.type) {
    case "charge.refund.updated": {
      const refund = event.data.object as RefundLike;
      if (refund.status !== "failed") return "handled-no-effect";
      return await processRefundFailure(db, gateway, refund, event.id);
    }
    case "charge.dispute.created":
    case "charge.dispute.updated":
    case "charge.dispute.closed":
    case "charge.dispute.funds_withdrawn":
    case "charge.dispute.funds_reinstated":
      return await processDispute(
        db,
        gateway,
        event.type,
        event.data.object as DisputeLike,
        event.id,
      );
    default:
      return "unrelated";
  }
}
