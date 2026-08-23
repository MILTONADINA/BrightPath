import { missingSettlementContract } from "../_shared/missing-database-contract.ts";
import {
  buildStripeSubscriptionCollectionReference,
} from "./subscription-collection-lifecycle.ts";

type DbError = { message?: string; code?: string } | null;

export interface StripeSubscriptionReservationRpcClient {
  rpc(
    functionName: "reserve_stripe_subscription_collection",
    args: { p_invoice_id: string; p_tenant_id: string },
  ): PromiseLike<{ data: unknown; error: DbError }>;
}

export type StripeSubscriptionReservation =
  | { outcome: "not_found" | "not_payable" | "in_progress" }
  | {
    outcome: "recover";
    paymentId: string;
    paymentReference: string;
    amount: string;
    currency: string;
  }
  | {
    outcome: "reserved" | "resume";
    paymentId: string;
    paymentReference: string;
    reservationKey: string;
    amount: string;
    currency: string;
  };

function exactPositiveDecimal(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d+\.\d{2}$/.test(value)) return false;
  return BigInt(value.replace(".", "")) > 0n;
}

export async function reserveStripeSubscriptionCollection(
  db: StripeSubscriptionReservationRpcClient,
  invoiceId: string,
  tenantId: string,
): Promise<StripeSubscriptionReservation> {
  const { data, error } = await db.rpc(
    "reserve_stripe_subscription_collection",
    { p_invoice_id: invoiceId, p_tenant_id: tenantId },
  );
  if (error) {
    // The reservation is what stops one invoice being collected twice. When the
    // RPC itself is absent from this database (its migration is still queued),
    // proceeding unreserved would risk charging a payer twice, so this stays a
    // refusal — but one that names the missing contract instead of surfacing as
    // an anonymous "reservation RPC failed" on every card attempt.
    throw missingSettlementContract(
      error,
      "reserve_stripe_subscription_collection",
      `subscription invoice ${invoiceId}`,
    ) ??
      new Error(
        error.message ?? "Stripe subscription reservation RPC failed",
      );
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Stripe subscription reservation RPC returned no state");
  }
  const row = data as Record<string, unknown>;
  if (
    row.outcome === "not_found" || row.outcome === "not_payable" ||
    row.outcome === "in_progress"
  ) {
    return { outcome: row.outcome };
  }
  if (
    row.outcome !== "reserved" && row.outcome !== "resume" &&
    row.outcome !== "recover"
  ) {
    throw new Error(
      "Stripe subscription reservation RPC returned invalid state",
    );
  }
  if (
    typeof row.payment_id !== "string" ||
    typeof row.payment_reference !== "string" ||
    !exactPositiveDecimal(row.amount) ||
    typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency)
  ) {
    throw new Error(
      "Stripe subscription reservation RPC returned invalid state",
    );
  }
  if (row.outcome === "recover") {
    return {
      outcome: "recover",
      paymentId: row.payment_id,
      paymentReference: row.payment_reference,
      amount: row.amount,
      currency: row.currency,
    };
  }
  if (
    typeof row.reservation_key !== "string" ||
    row.payment_reference !==
      buildStripeSubscriptionCollectionReference(row.reservation_key)
  ) {
    throw new Error(
      "Stripe subscription reservation RPC returned invalid state",
    );
  }
  return {
    outcome: row.outcome,
    paymentId: row.payment_id,
    paymentReference: row.payment_reference,
    reservationKey: row.reservation_key,
    amount: row.amount,
    currency: row.currency,
  };
}
