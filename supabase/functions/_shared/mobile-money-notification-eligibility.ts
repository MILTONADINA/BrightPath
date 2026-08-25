/** A success receipt is valid only after cash was allocated to an invoice. */
export function isCreditedFeePayment(
  payment:
    | {
      status?: unknown;
      invoice_id?: unknown;
      metadata?: unknown;
    }
    | null
    | undefined,
): boolean {
  if (!payment || payment.status !== "completed") return false;
  if (typeof payment.invoice_id !== "string" || !payment.invoice_id) {
    return false;
  }
  const metadata = payment.metadata;
  return !(metadata && typeof metadata === "object" &&
    (metadata as Record<string, unknown>).needs_review === true);
}
