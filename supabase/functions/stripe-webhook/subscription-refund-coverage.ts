export type SubscriptionInvoiceRefundStatus = "paid" | "partial" | "refunded";

function decimalCents(value: string, context: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error(`${context} is not an exact Decimal(15,2)`);
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
}

/** Pure exact status rule mirrored by the transactional PostgreSQL RPC. */
export function deriveSubscriptionInvoiceRefundStatus(
  totalAmount: string,
  remainingCoverage: string,
): SubscriptionInvoiceRefundStatus {
  const total = decimalCents(totalAmount, "subscription invoice total");
  const coverage = decimalCents(
    remainingCoverage,
    "subscription refund coverage",
  );
  if (total <= 0n) throw new Error("subscription invoice has an invalid total");
  if (coverage <= 0n) return "refunded";
  return coverage >= total ? "paid" : "partial";
}
