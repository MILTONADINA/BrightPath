import { UnprocessableEntityException } from '@nestjs/common';

/** The policy kind that gates a redundancy proposal (feature-16 FR-012, FR-022). */
export const REDUNDANCY_POLICY_KIND = 'redundancy_selection' as const;

/**
 * FR-022: with no published redundancy selection policy for this school and
 * jurisdiction, the proposal path is disabled and refuses before any write.
 */
export function assertRedundancyPolicyConfigured(
  policy: { id: string } | null,
): asserts policy is { id: string } {
  if (!policy) {
    throw new UnprocessableEntityException({
      code: 'EMPLOYMENT_POLICY_NOT_CONFIGURED',
      message:
        'No redundancy selection policy version is configured for this school and jurisdiction; redundancy proposals are disabled',
    });
  }
}

/**
 * A recorded proposal is never a decision (FR-012). It commits no decision, ends no
 * employment and writes no payroll or custody effect in this build.
 */
export const REDUNDANCY_PROPOSAL_EFFECT = {
  decisionCommitted: false,
  employmentEnded: false,
  payrollWrite: false,
} as const;
