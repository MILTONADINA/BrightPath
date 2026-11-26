/**
 * Portal paths from one recorded settlement to its next ledger steps
 * (BP-PAYMENT-ALLOCATE-001 FR-022, BP-PAYMENT-REVERSAL-001 FR-028).
 */
export const allocationPath = (settlementId: string) =>
  `/finance/collection/settlements/${encodeURIComponent(settlementId)}`;

export const reversalPath = (settlementId: string) =>
  `/finance/collection/reversals?settlement=${encodeURIComponent(settlementId)}`;
