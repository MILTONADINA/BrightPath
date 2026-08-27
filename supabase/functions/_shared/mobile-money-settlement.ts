export type MobileMoneySettlementProvider = "mpesa" | "airtel" | "mtn";

type CanonicalSettlementBase = {
  payment_id: string;
  tenant_id: string;
  provider_amount: string;
  provider_currency: string;
  provider_reference: string;
  processed_at: string;
};

export type CanonicalMobileMoneySettlementRequest =
  | {
    kind: "fee";
    provider: MobileMoneySettlementProvider;
    metadata: Record<string, unknown>;
    provider_livemode?: never;
    provider_source?: never;
  } & CanonicalSettlementBase
  | {
    kind: "fee";
    provider: "stripe";
    metadata: Record<string, unknown>;
    provider_livemode: boolean;
    provider_source: "tenant";
  } & CanonicalSettlementBase
  | {
    kind: "subscription";
    provider: MobileMoneySettlementProvider;
    provider_livemode?: never;
    provider_source?: never;
  } & CanonicalSettlementBase;

export interface MobileMoneySettlementClient {
  settleMobileMoney(
    request: CanonicalMobileMoneySettlementRequest,
  ): PromiseLike<{ data: unknown; error: unknown }>;
}

export type MobileMoneySettlement =
  | { state: "settled"; error: null }
  | { state: "quarantined"; error: null }
  | { state: "unchanged"; error: null }
  | { state: "retryable-error"; error: unknown };

/**
 * A settlement outcome is derived ONLY from what the database actually said.
 *
 * The canonical NestJS endpoint owns one applied-schema database transaction.
 * Any transport/database failure stays retryable because money that was not
 * proven settled must never be acknowledged to the provider.
 */
function classifySettlement(
  result: {
    data: unknown;
    error: unknown;
  },
): MobileMoneySettlement {
  if (result.error) {
    return {
      state: "retryable-error",
      error: result.error,
    };
  }
  if (result.data === "settled") {
    return { state: "settled", error: null };
  }
  // A provider-confirmed receipt whose locked financial relations are unsafe
  // is terminal provider truth, not a retryable database failure. PostgreSQL
  // persisted the cash as completed/unmatched + needs_review without crediting
  // an invoice. Replays return the same state and must be acknowledged.
  if (result.data === "quarantined") {
    return { state: "quarantined", error: null };
  }
  if (result.data === "unchanged") {
    return { state: "unchanged", error: null };
  }
  return {
    state: "retryable-error",
    error: new Error(
      "Canonical mobile-money settlement returned an invalid outcome",
    ),
  };
}

/**
 * Atomically transitions a pending student-fee payment, credits its linked
 * invoice, and records its allocation. PostgreSQL rolls every write back if any
 * downstream step fails, so no compensating network write is required.
 */
export async function settleMobileMoneyFeePayment(
  client: MobileMoneySettlementClient,
  input: {
    paymentId: string;
    tenantId: string;
    metadata: Record<string, unknown>;
    providerAmount: string;
    providerCurrency: string;
    providerReference: string;
    provider: MobileMoneySettlementProvider | "stripe";
    providerLivemode?: boolean;
    providerSource?: "tenant";
    processedAt: string;
  },
): Promise<MobileMoneySettlement> {
  const base = {
    kind: "fee" as const,
    payment_id: input.paymentId,
    tenant_id: input.tenantId,
    provider_amount: input.providerAmount,
    provider_currency: input.providerCurrency,
    provider_reference: input.providerReference,
    metadata: input.metadata,
    processed_at: input.processedAt,
  };
  let request: CanonicalMobileMoneySettlementRequest;
  if (input.provider === "stripe") {
    if (
      typeof input.providerLivemode !== "boolean" ||
      input.providerSource !== "tenant"
    ) {
      return {
        state: "retryable-error",
        error: new Error("Stripe settlement provenance is incomplete"),
      };
    }
    request = {
      ...base,
      provider: "stripe",
      provider_livemode: input.providerLivemode,
      provider_source: input.providerSource,
    };
  } else {
    request = { ...base, provider: input.provider };
  }
  return classifySettlement(
    await client.settleMobileMoney(request),
  );
}

/**
 * Atomically transitions a pending owner-subscription payment and marks its
 * linked invoice paid. A missing/failed invoice write aborts the transaction.
 */
export async function settleMobileMoneySubscriptionPayment(
  client: MobileMoneySettlementClient,
  input: {
    paymentId: string;
    tenantId: string;
    providerAmount: string;
    providerCurrency: string;
    providerReference: string;
    provider: MobileMoneySettlementProvider;
    processedAt: string;
  },
): Promise<MobileMoneySettlement> {
  return classifySettlement(
    await client.settleMobileMoney({
      kind: "subscription",
      payment_id: input.paymentId,
      tenant_id: input.tenantId,
      provider: input.provider,
      provider_amount: input.providerAmount,
      provider_currency: input.providerCurrency,
      provider_reference: input.providerReference,
      processed_at: input.processedAt,
    }),
  );
}
