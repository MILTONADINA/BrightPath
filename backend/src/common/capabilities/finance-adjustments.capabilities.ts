/**
 * Feature 18 (finance adjustments) capability vocabulary.
 *
 * Source: features/feature-18-finance-adjustments.md, "Data Ownership &
 * Isolation" -> Capabilities, plus `finance.settlement.allocate` from the API
 * table. A role label ("finance", "owner", "principal", guardian, sponsor) is
 * never blanket permission (docs/architecture/RBAC.md).
 *
 * Grants are DENY-BY-DEFAULT: OWNER-GRANT-001 (which roles prepare, approve
 * and reverse) is undecided, so the grant table is intentionally empty and no
 * role resolves to any capability. Adding a grant is an owner-approved,
 * reviewed change to this file, never a runtime flag.
 */
export const FINANCE_ADJUSTMENTS_CAPABILITIES = [
  'finance.settlement.record',
  'finance.settlement.allocate',
  'finance.correction.append',
  'finance.correction.approve',
  'finance.report.view',
  'finance.export.generate',
  'finance.export.retrieve',
  'finance.policy.threshold',
  'finance.plan.agree',
  'aid.policy.publish',
  'aid.application.review',
  'aid.decision.record',
  'aid.credit.apply',
  'aid.appeal.decide',
] as const;

export type FinanceAdjustmentsCapability =
  (typeof FINANCE_ADJUSTMENTS_CAPABILITIES)[number];

/**
 * role -> capabilities. Empty until OWNER-GRANT-001 is decided. Typed as a
 * readonly record so a grant can only be added by editing this file.
 */
export const FINANCE_ADJUSTMENTS_GRANTS: Readonly<
  Record<string, readonly FinanceAdjustmentsCapability[]>
> = Object.freeze({});

/** Capabilities a role row grants; unknown roles and wildcards grant none. */
export function financeAdjustmentsCapabilitiesForRole(
  role: string,
  grants: Readonly<
    Record<string, readonly FinanceAdjustmentsCapability[]>
  > = FINANCE_ADJUSTMENTS_GRANTS,
): readonly FinanceAdjustmentsCapability[] {
  if (!Object.prototype.hasOwnProperty.call(grants, role)) return [];
  return grants[role] ?? [];
}
