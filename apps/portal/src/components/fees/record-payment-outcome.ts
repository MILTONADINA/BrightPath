/** Outcome classification for the staff payment record (PREFLIGHT G5.2); see record-payment-receipt.tsx. */
import { normalizeExactMoney } from "@/lib/exact-money";
import type { PaymentMethod } from "./PaymentMethodSelector";

export type PaymentCommitPhase = "idle" | "sending" | "unconfirmed";

/** `amount` is the user's typed text, never a float (CreatePaymentDto is @IsExactMoney). */
export function blankPaymentForm(balance: string): {
  amount: string;
  method: PaymentMethod;
  payment_reference: string;
  phone_number?: string;
} {
  return { amount: normalizeExactMoney(balance) ?? "", method: "cash", payment_reference: "", phone_number: "" };
}

/** Said when the server answers with an earlier settlement and stored nothing new. */
export const REPLAYED_PAYMENT_MESSAGE =
  "This payment was already recorded earlier. Nothing new was added and no receipt was sent. If this is a separate payment, check the invoice's payment history, then record it again.";

/** True when the server replayed an earlier settlement instead of storing this send. */
export function isReplayedPayment(payment: unknown): boolean {
  if (typeof payment !== "object" || payment === null) return false;
  return (payment as { replayed?: unknown }).replayed === true;
}

/** True when the outcome is unknown: no response at all, or a 5xx. */
export function isPaymentOutcomeUnknown(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const response = (error as { response?: { status?: unknown } }).response;
  if (response === undefined || response === null) return true;
  return typeof response.status === "number" && response.status >= 500;
}
