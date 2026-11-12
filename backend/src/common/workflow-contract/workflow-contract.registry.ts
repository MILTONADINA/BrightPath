import { buildWorkflowTransitionContract } from './workflow-contract.builder';
import type {
  WorkflowContractDefinition,
  WorkflowTransitionContract,
} from './workflow-contract.types';

/**
 * Stable transition ids. A handler binds to one of these through
 * `@WorkflowTransition(...)`; the id is server-derived and never read from a
 * request. Aggregates adopt the contract one at a time (report-only first).
 */
export const WORKFLOW_TRANSITION_IDS = {
  ATTENDANCE_POLICY_PUBLISH: 'attendance_policy.publish',
} as const;
export type WorkflowTransitionId =
  (typeof WORKFLOW_TRANSITION_IDS)[keyof typeof WORKFLOW_TRANSITION_IDS];

/** Contract versions that were ever published; anything else never existed. */
export const WORKFLOW_PUBLISHED_CONTRACT_VERSIONS: readonly string[] = ['1'];

/**
 * The single source of truth (O-94-1). The generated JSON export, the client
 * projection, the diagram and the acceptance cases are all derived from it.
 */
export const WORKFLOW_CONTRACT_DEFINITION: WorkflowContractDefinition = {
  contract_version: '1',
  aggregates: [
    {
      aggregate_id: 'attendance_policy_version',
      states: ['draft', 'published', 'superseded'],
      terminal_states: ['superseded'],
      invariants: [
        'at most one published version per tenant and school',
        'a published version is never edited; a change is a new version',
      ],
      retention_class: 'immutable_academic_history',
    },
  ],
  transitions: [
    {
      transition_id: WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
      catalogue_operation_id: 'attendance.policy.publish',
      aggregate_id: 'attendance_policy_version',
      from_state: 'draft',
      to_state: 'published',
      handler: { method: 'POST', path: 'attendance/policies/:id/publish' },
      owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
      capability: 'attendance.policy.publish',
      scope: {
        tenant: 'required',
        leaf_school: 'required',
        resource: 'attendance_policy_version',
      },
      separation_of_duty: 'none_declared',
      command_dto: 'PublishPolicyDto',
      version_rule: {
        base_version: 'required',
        dependency_versions: [],
        policy_version: 'none',
      },
      transaction_boundary: 'single_database_transaction',
      audit_event: 'workflow.transition.committed',
      outbox: 'none',
      effect_cardinality: 'NONE',
      idempotency: {
        replay: 'same intent_id returns the version this intent published',
        concurrency:
          'compare-and-set on the draft status inside the transaction',
        timeout: 'indeterminate until reconciled by intent_id',
        partial_failure:
          'the publish function is atomic; no partial state exists',
      },
      notice: 'none',
      correction:
        'publish a new draft version; a published version is immutable',
      cancellation: 'a draft may be abandoned before publication',
      recovery: 'forward recovery by publishing a corrected version',
      retention_class: 'immutable_academic_history',
      signals: {
        owner: 'attendance-lane',
        runbook: 'docs/LAUNCH_RUNBOOK.md#unknown-transition-spike',
        threshold: 'PENDING_MEASUREMENT',
      },
      enforcement: 'report_only',
    },
  ],
};

/** Built at import time: an invalid contract fails the build and startup. */
export const PUBLISHED_WORKFLOW_CONTRACT: WorkflowTransitionContract =
  buildWorkflowTransitionContract(WORKFLOW_CONTRACT_DEFINITION);
