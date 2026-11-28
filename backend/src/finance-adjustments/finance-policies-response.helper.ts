import type {
  finance_approval_policies,
  finance_approval_policy_approvals,
} from '@prisma/client';
import { FinanceAdjustmentsApprovalPolicyResponseDto } from './dto/finance-adjustments-policy.dto';

export type PolicyRow = finance_approval_policies & {
  approval: finance_approval_policy_approvals | null;
};

/** Approval-policy response projection, moved verbatim from FinancePoliciesService.toResponse. */
export function approvalPolicyResponse(
  row: PolicyRow,
  replayed: boolean,
): FinanceAdjustmentsApprovalPolicyResponseDto {
  return {
    id: row.id,
    currency: row.currency,
    version: row.version,
    single_approver_limit_minor: row.single_approver_limit_minor.toString(),
    aggregation_window_days: row.aggregation_window_days,
    effective_from: row.effective_from.toISOString(),
    state: row.approval ? 'approved' : 'pending_approval',
    replayed,
  };
}
