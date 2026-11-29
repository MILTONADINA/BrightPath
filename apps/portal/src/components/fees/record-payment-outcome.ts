/** Outcome classification for the staff payment record (PREFLIGHT G5.2); see record-payment-receipt.tsx. */
export type PaymentCommitPhase = "idle" | "sending" | "unconfirmed";

/** True when the outcome is unknown: no response at all, or a 5xx. */
export function isPaymentOutcomeUnknown(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const response = (error as { response?: { status?: unknown } }).response;
  if (response === undefined || response === null) return true;
  return typeof response.status === "number" && response.status >= 500;
}
