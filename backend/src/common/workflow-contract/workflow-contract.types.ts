/**
 * Workflow transition contract types (feature 94, FR-004 / FR-005).
 *
 * The contract is DATA owned by the backend build (O-94-1: a TypeScript const in
 * backend/src/common is the single source). It grants no authority: a capability
 * name is a label the owning feature enforces, role rank never creates it.
 */

export const WORKFLOW_EFFECT_CARDINALITIES = [
  'NONE',
  'ZERO_OR_ONE',
  'BOUNDED',
] as const;
export type WorkflowEffectCardinality =
  (typeof WORKFLOW_EFFECT_CARDINALITIES)[number];

export const WORKFLOW_ENFORCEMENT_MODES = ['report_only', 'enforcing'] as const;
export type WorkflowEnforcementMode =
  (typeof WORKFLOW_ENFORCEMENT_MODES)[number];

export interface WorkflowAggregateDefinition {
  readonly aggregate_id: string;
  /** Closed enum of states; a state outside it is WORKFLOW.STATE.UNKNOWN. */
  readonly states: readonly string[];
  readonly terminal_states: readonly string[];
  readonly invariants: readonly string[];
  readonly retention_class: string;
}

export interface WorkflowScopePredicate {
  /** Tenant predicate is mandatory on every transition (Prisma bypasses RLS). */
  readonly tenant: 'required';
  /** Leaf school (ADR-006) or a closed control-plane class. */
  readonly leaf_school: 'required' | 'control_plane_class';
  readonly resource: string;
}

export interface WorkflowVersionRule {
  /** The authoritative base version the caller must present. */
  readonly base_version: 'required';
  readonly dependency_versions: readonly string[];
  readonly policy_version: 'pinned' | 'none';
}

export interface WorkflowSignals {
  readonly owner: string;
  readonly runbook: string;
  /** Stays PENDING_MEASUREMENT until OWNER-OPS-001 targets exist (BR-02). */
  readonly threshold: 'PENDING_MEASUREMENT';
}

export interface WorkflowTransitionEntry {
  readonly transition_id: string;
  /** Immutable operation type; server-derived, never accepted from a client. */
  readonly catalogue_operation_id: string;
  readonly aggregate_id: string;
  readonly from_state: string;
  readonly to_state: string;
  readonly handler: {
    readonly method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly path: string;
  };
  readonly owning_requirement_id: string;
  readonly capability: string;
  readonly scope: WorkflowScopePredicate;
  readonly separation_of_duty: string;
  readonly command_dto: string;
  readonly version_rule: WorkflowVersionRule;
  readonly transaction_boundary: string;
  readonly audit_event: string;
  readonly outbox: 'none' | 'same_transaction';
  readonly effect_cardinality: WorkflowEffectCardinality;
  readonly idempotency: {
    readonly replay: string;
    readonly concurrency: string;
    readonly timeout: string;
    readonly partial_failure: string;
  };
  readonly notice: string;
  readonly correction: string;
  readonly cancellation: string;
  readonly recovery: string;
  readonly retention_class: string;
  readonly signals: WorkflowSignals;
  readonly enforcement: WorkflowEnforcementMode;
}

export interface WorkflowContractDefinition {
  readonly contract_version: string;
  readonly aggregates: readonly WorkflowAggregateDefinition[];
  readonly transitions: readonly WorkflowTransitionEntry[];
}

export interface WorkflowTransitionContract extends WorkflowContractDefinition {
  /** Content digest of the canonical definition; binds diagrams and clients. */
  readonly digest: string;
}
