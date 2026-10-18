/**
 * A fee receipt is publishable only after the canonical settlement boundary
 * proves that the invoice credit committed. Payment-row status is deliberately
 * insufficient: a provider-confirmed quarantine is also terminal/completed.
 */
export function isCreditedFeeSettlement(
  value: unknown,
): value is { state: "settled"; error: null } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const settlement = value as Record<string, unknown>;
  return Object.keys(settlement).length === 2 &&
    settlement.state === "settled" && settlement.error === null;
}
