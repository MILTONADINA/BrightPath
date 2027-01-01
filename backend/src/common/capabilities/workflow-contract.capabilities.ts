/**
 * Feature 94 capabilities (BPB-WORKFLOW-CONTRACT).
 *
 * PROVISIONAL, the owner confirms before main. All three are platform duties:
 * a signed operator roster entry naming the capability plus a live
 * platform_operator grant, with this session's second factor. The role map
 * below stays empty on purpose: no role, rank or wildcard holds any of them.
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
