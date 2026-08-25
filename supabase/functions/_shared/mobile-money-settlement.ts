export type CanonicalMobileMoneySettlementRequest =
  | {
    kind: "fee";
    payment_id: string;
    tenant_id: string;
    metadata: Record<string, unknown>;
    processed_at: string;
  }
  | {
    kind: "subscription";
    payment_id: string;
    tenant_id: string;
    processed_at: string;
  };

export interface MobileMoneySettlementClient {
  settleMobileMoney(
    request: CanonicalMobileMoneySettlementRequest,
  ): PromiseLike<{ data: unknown; error: unknown }>;
}

export type MobileMoneySettlement =
  | { state: "settled"; error: null }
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
    processedAt: string;
  },
): Promise<MobileMoneySettlement> {
  return classifySettlement(
    await client.settleMobileMoney({
      kind: "fee",
      payment_id: input.paymentId,
      tenant_id: input.tenantId,
      metadata: input.metadata,
      processed_at: input.processedAt,
    }),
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
    processedAt: string;
  },
): Promise<MobileMoneySettlement> {
  return classifySettlement(
    await client.settleMobileMoney({
      kind: "subscription",
      payment_id: input.paymentId,
      tenant_id: input.tenantId,
      processed_at: input.processedAt,
    }),
  );
}
