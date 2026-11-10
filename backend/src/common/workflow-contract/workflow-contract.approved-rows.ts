/**
 * Approved atomic Product Specification rows that own an executable workflow
 * (FR-001). A row names the only actors, thresholds, providers, sanctions and
 * schedules an outcome under it may use; everything else is an unapproved
 * element. The register CSV carries no element names, so the names live here
 * and the spec cross-checks each requirement id against the register.
 */
export interface WorkflowApprovedAtomicRow {
  readonly requirement_id: string;
  readonly record_kind: 'ATOMIC_REQUIREMENT';
  readonly disposition: 'APPROVED_REQUIREMENT';
  readonly actors: readonly string[];
  readonly thresholds: readonly string[];
  readonly providers: readonly string[];
  readonly sanctions: readonly string[];
  readonly schedules: readonly string[];
}

export const WORKFLOW_APPROVED_ATOMIC_ROWS: readonly WorkflowApprovedAtomicRow[] =
  [
    {
      requirement_id: 'BP-ATTENDANCE-POLICY-001',
      record_kind: 'ATOMIC_REQUIREMENT',
      disposition: 'APPROVED_REQUIREMENT',
      actors: ['attendance.policy.publish'],
      thresholds: [],
      providers: [],
      sanctions: [],
      schedules: [],
    },
  ];
