/**
 * Feature 94 capabilities (BPB-WORKFLOW-CONTRACT).
 *
 * Grants are deny-by-default: OWNER-GRANT-001 (which roles hold which
 * capability) is undecided, so no role, rank or wildcard holds any of these.
 * Support lookup of a transition record and the evaluation or reading of a
 * workflow-outcome admission are unavailable until the owner decides: the
 * routes carry an empty role list, so the RolesGuard refuses every caller.
 */
import type { AppRole } from '../../auth/app-roles';

export const WORKFLOW_CONTRACT_CAPABILITIES = [
  'workflow.transition_record.read',
  'workflow.outcome_admission.evaluate',
  'workflow.outcome_admission.read',
] as const;
export type WorkflowContractCapability =
  (typeof WORKFLOW_CONTRACT_CAPABILITIES)[number];

export const WORKFLOW_CONTRACT_CAPABILITY_GRANTS: Readonly<
  Record<WorkflowContractCapability, readonly AppRole[]>
> = {
  'workflow.transition_record.read': [],
  'workflow.outcome_admission.evaluate': [],
  'workflow.outcome_admission.read': [],
};

export function workflowContractCapabilityGranted(
  capability: WorkflowContractCapability,
  roles: readonly string[],
): boolean {
  const granted: readonly string[] =
    WORKFLOW_CONTRACT_CAPABILITY_GRANTS[capability];
  return roles.some((role) => granted.includes(role));
}
