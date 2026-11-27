export type RefundTransition = "approve" | "reject" | "confirm";

const TRANSITION_ROLES: Record<RefundTransition, ReadonlySet<string>> = {
  approve: new Set(["admin", "principal"]),
  reject: new Set(["admin", "principal"]),
  confirm: new Set(["admin", "finance"]),
};

/**
 * Mirrors FinanceRefundsWorkflowController's authoritative transition matrix.
 * `confirm` is the read-only /refunds/:id/process confirmation of an applied
 * refund; it is not an approval and cannot move requested -> applied.
 */
export function canRunRefundTransition(
  transition: RefundTransition,
  hasRole: (role: string) => boolean,
): boolean {
  return [...TRANSITION_ROLES[transition]].some(hasRole);
}
