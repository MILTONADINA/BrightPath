import {
  missingSettlementContract,
  type SettlementContractFunction,
} from "./missing-database-contract.ts";

export interface MobileMoneySettlementClient {
  rpc(
    functionName: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: unknown }>;
}

export type MobileMoneySettlement =
  | { state: "settled"; error: null }
  | { state: "unchanged"; error: null }
  | { state: "retryable-error"; error: unknown };

/**
 * A settlement outcome is derived ONLY from what the database actually said.
 *
 * A missing settlement function (PGRST202/42883 — the RPC lives in a migration
 * that has not been applied to this project) stays `retryable-error`, because
 * money the database cannot settle atomically must never be acknowledged to the
 * provider. What changes is the diagnosis it carries: without it, "every
 * mobile-money callback for every tenant fails because the contract was never
 * deployed" is indistinguishable from a transient database error, and the
 * outage hides behind a retry that can never succeed (INV-CONTRACT-008).
 */
function classifySettlement(
  result: {
    data: unknown;
    error: unknown;
  },
  functionName: SettlementContractFunction,
  paymentId: string,
): MobileMoneySettlement {
  if (result.error) {
    return {
      state: "retryable-error",
      error: missingSettlementContract(
        result.error,
        functionName,
        // Internal payment id only — never the payer's phone/email (INV-SEC-005).
        `payment ${paymentId}`,
      ) ?? result.error,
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
    error: new Error("Mobile-money settlement RPC returned an invalid outcome"),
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
    await client.rpc(
      "settle_mobile_money_fee_payment",
      {
        p_payment_id: input.paymentId,
        p_tenant_id: input.tenantId,
        p_metadata: input.metadata,
        p_processed_at: input.processedAt,
      },
    ),
    "settle_mobile_money_fee_payment",
    input.paymentId,
  );
}

/**
 * Atomically transitions a pending owner-subscription payment and marks its
 * linked invoice paid. A missing/failed invoice write aborts the whole RPC.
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
    await client.rpc(
      "settle_mobile_money_subscription_payment",
      {
        p_payment_id: input.paymentId,
        p_tenant_id: input.tenantId,
        p_processed_at: input.processedAt,
      },
    ),
    "settle_mobile_money_subscription_payment",
    input.paymentId,
  );
}
