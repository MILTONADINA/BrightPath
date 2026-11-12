/**
 * BPB-WORKFLOW-CONTRACT D2 - pure policy for feature 94 (non-activating).
 *
 * The fail-closed transition decision (FR-007) and the derived-artifact exports.
 * No I/O, no Nest, no clock. It grants no authority; role labels, rank and
 * wildcards never create it.
 */
import { ErrorCode } from './errors/error-codes';
import type {
  WorkflowTransitionContract,
  WorkflowTransitionEntry,
} from './workflow-contract/workflow-contract.types';

export {
  deriveWorkflowAcceptanceCases,
  detectWorkflowClientModelDivergence,
  detectWorkflowDiagramDivergence,
  projectWorkflowClientModel,
  renderWorkflowDiagram,
} from './workflow-contract/workflow-contract.derive';

// Admission and reachability live in the feature module (feature 94); they are
// re-exported so the anchored D2-D5 specs keep their stable import path.
export {
  decideWorkflowOutcomeReachability,
  evaluateWorkflowOutcomeAdmission,
  WORKFLOW_ELEMENT_KINDS,
  workflowDeclarationForEntry,
} from '../workflow-contract/workflow-outcome-admission.helper';
export type {
  WorkflowElementKind,
  WorkflowOutcomeAdmission,
  WorkflowOutcomeDeclaration,
  WorkflowReachabilityReason,
  WorkflowUnapprovedElement,
} from '../workflow-contract/workflow-outcome-admission.helper';

// -------------------------------------------------------------- transitions

export interface WorkflowTransitionRequest {
  readonly transition_id: string;
  readonly current_state: string;
  readonly current_version: number;
  /** The caller's authoritative base version; null when not presented. */
  readonly base_version: number | null;
  /** A published-version PIN the caller asserts; never authority. */
  readonly asserted_contract_version?: string;
}

export type WorkflowTransitionDecision =
  | { readonly ok: true; readonly entry: WorkflowTransitionEntry }
  | {
      readonly ok: false;
      readonly code: ErrorCode;
      /** Generic client hint; never names the state graph (OWNER-API-001). */
      readonly reconcile:
        'reload_and_retry' | 'action_unavailable' | 'not_permitted_now';
    };

const refuse = (
  code: ErrorCode,
  reconcile: 'reload_and_retry' | 'action_unavailable' | 'not_permitted_now',
): WorkflowTransitionDecision => ({ ok: false, code, reconcile });

/**
 * The binding check needs no aggregate state: a never-published contract
 * version, then a transition id the contract does not contain.
 */
export function decideWorkflowBinding(
  contract: WorkflowTransitionContract,
  publishedVersions: readonly string[],
  transitionId: string,
  assertedContractVersion?: string,
): WorkflowTransitionDecision {
  if (
    assertedContractVersion !== undefined &&
    !publishedVersions.includes(assertedContractVersion)
  ) {
    return refuse(ErrorCode.WORKFLOW_VERSION_UNKNOWN, 'action_unavailable');
  }
  const entry = contract.transitions.find(
    (candidate) => candidate.transition_id === transitionId,
  );
  if (!entry)
    return refuse(ErrorCode.WORKFLOW_TRANSITION_UNKNOWN, 'action_unavailable');
  return { ok: true, entry };
}

/**
 * FR-007: unknown version, unknown transition, unknown state, stale base
 * version, then a state that does not permit the transition. A timestamp,
 * boolean or status label never substitutes for a contract entry.
 */
export function decideWorkflowTransition(
  contract: WorkflowTransitionContract,
  publishedVersions: readonly string[],
  request: WorkflowTransitionRequest,
): WorkflowTransitionDecision {
  const bound = decideWorkflowBinding(
    contract,
    publishedVersions,
    request.transition_id,
    request.asserted_contract_version,
  );
  if (!bound.ok) return bound;
  const entry = bound.entry;
  const aggregate = contract.aggregates.find(
    (a) => a.aggregate_id === entry.aggregate_id,
  );
  if (!aggregate?.states.includes(request.current_state)) {
    return refuse(ErrorCode.WORKFLOW_STATE_UNKNOWN, 'action_unavailable');
  }
  if (
    request.base_version === null ||
    request.base_version !== request.current_version
  ) {
    return refuse(ErrorCode.WORKFLOW_VERSION_STALE, 'reload_and_retry');
  }
  if (request.current_state !== entry.from_state) {
    return refuse(
      ErrorCode.WORKFLOW_TRANSITION_NOT_ALLOWED,
      'not_permitted_now',
    );
  }
  return { ok: true, entry };
}
