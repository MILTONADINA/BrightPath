export type RefundTransition = "approve" | "reject" | "process";

const TRANSITION_ROLES: Record<RefundTransition, ReadonlySet<string>> = {
  approve: new Set(["admin", "principal"]),
  reject: new Set(["admin", "principal"]),
  process: new Set(["admin", "finance"]),
};

/** Mirrors FinanceRefundsWorkflowController's authoritative transition matrix. */
export function canRunRefundTransition(
  transition: RefundTransition,
  hasRole: (role: string) => boolean,
): boolean {
  return [...TRANSITION_ROLES[transition]].some(hasRole);
}
