/**
 * Feature 94 capabilities (BPB-WORKFLOW-CONTRACT).
 *
 * Grants are deny-by-default: OWNER-GRANT-001 (which roles hold which
 * capability) is undecided, so no role, rank or wildcard holds any of these.
 * Support lookup of a transition record is unavailable until the owner decides.
 */
export const WORKFLOW_CONTRACT_CAPABILITIES = [
  'workflow.transition_record.read',
] as const;
export type WorkflowContractCapability =
  (typeof WORKFLOW_CONTRACT_CAPABILITIES)[number];

export const WORKFLOW_CONTRACT_CAPABILITY_GRANTS: Readonly<
  Record<WorkflowContractCapability, readonly string[]>
> = {
  'workflow.transition_record.read': [],
};

export function workflowContractCapabilityGranted(
  capability: WorkflowContractCapability,
  roles: readonly string[],
): boolean {
  const granted = WORKFLOW_CONTRACT_CAPABILITY_GRANTS[capability];
  return roles.some((role) => granted.includes(role));
}
