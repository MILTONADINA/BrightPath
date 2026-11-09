/**
 * Money-moving audit resources. Decided server-side from resourceType, never
 * from the caller. A failed persist for these is surfaced to the caller
 * (INV-SEC-010), so the money path cannot report success unaudited.
 */
export const MONEY_AUDIT_RESOURCE_TYPES: readonly string[] = [
  'Payment',
  'PaymentReversal',
  'Refund',
];
