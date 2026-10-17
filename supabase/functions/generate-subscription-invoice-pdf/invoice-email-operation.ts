const OPERATION_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

/**
 * One deliberate send owns one caller-generated operation id. Transport
 * retries reuse it; a later resend must use a new id.
 */
export function requireInvoiceEmailOperationId(value: unknown): string {
  if (typeof value !== "string" || !OPERATION_ID_PATTERN.test(value)) {
    throw new Error("A valid sendOperationId is required when emailing");
  }
  return value;
}

/** Namespace the child delivery key without treating the recipient as an action. */
export function invoiceEmailIdempotencyKey(
  tenantId: string,
  invoiceId: string,
  operationId: string,
): string {
  return `subscription-invoice:${tenantId}:${invoiceId}:${operationId}`;
}
