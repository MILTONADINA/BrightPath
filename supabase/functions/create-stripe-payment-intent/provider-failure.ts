/** Provider errors that prove Stripe rejected the request before collection. */
export function isDefinitiveStripeIntentRejection(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as Record<string, unknown>;
  const detail = [value.code, value.message, value.param]
    .map((part) => String(part ?? "").toLowerCase())
    .join(" ");
  // An idempotency conflict is evidence that a prior provider request exists,
  // not evidence that no PaymentIntent was created. The sentinel must survive.
  if (detail.includes("idempotenc") || detail.includes("idempotent")) {
    return false;
  }
  const type = String(value.type ?? value.code ?? "").toLowerCase();
  if (
    type === "stripeinvalidrequesterror" ||
    type === "invalid_request_error"
  ) return true;
  const status = typeof value.statusCode === "number"
    ? value.statusCode
    : typeof value.status === "number"
    ? value.status
    : null;
  return status !== null && status >= 400 && status < 500 &&
    ![408, 409, 429].includes(status);
}
