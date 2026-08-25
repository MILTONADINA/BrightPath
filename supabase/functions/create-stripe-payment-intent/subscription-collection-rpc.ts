import type { CanonicalStripeSettlementClient } from "../_shared/canonical-stripe-settlement.ts";
import {
  buildStripeSubscriptionCollectionReference,
} from "./subscription-collection-lifecycle.ts";

export type StripeSubscriptionReservationClient = Pick<
  CanonicalStripeSettlementClient,
  "reserveSubscription"
>;

export type StripeSubscriptionReservation =
  | { outcome: "not_found" }
  | { outcome: "not_payable" }
  | { outcome: "in_progress" }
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
  client: StripeSubscriptionReservationClient,
  invoiceId: string,
  tenantId: string,
): Promise<StripeSubscriptionReservation> {
  const data = await client.reserveSubscription({
    invoice_id: invoiceId,
    tenant_id: tenantId,
  });
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Stripe subscription reservation returned no state");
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
      "Stripe subscription reservation returned invalid state",
    );
  }
  if (
    typeof row.payment_id !== "string" ||
    typeof row.payment_reference !== "string" ||
    !exactPositiveDecimal(row.amount) ||
    typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency)
  ) {
    throw new Error(
      "Stripe subscription reservation returned invalid state",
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
      "Stripe subscription reservation returned invalid state",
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
