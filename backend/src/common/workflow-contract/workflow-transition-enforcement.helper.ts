import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  decideWorkflowTransition,
  type WorkflowTransitionRequest,
} from '../graph-workflow-contract-policy-helper';
import { logWorkflowTransition } from './workflow-transition-record.helper';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
  WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
} from './workflow-contract.registry';
import type { WorkflowTransitionEntry } from './workflow-contract.types';

/** Generic client messages; none names the state graph or an identifier. */
export const WORKFLOW_REFUSAL_MESSAGES: Partial<Record<ErrorCode, string>> = {
  [ErrorCode.WORKFLOW_TRANSITION_UNKNOWN]:
    'This action is no longer available.',
  [ErrorCode.WORKFLOW_STATE_UNKNOWN]: 'This action is no longer available.',
  [ErrorCode.WORKFLOW_VERSION_UNKNOWN]: 'This action is no longer available.',
  [ErrorCode.WORKFLOW_VERSION_STALE]:
    'This record changed. Reload and try again.',
  [ErrorCode.WORKFLOW_TRANSITION_NOT_ALLOWED]:
    'This action is not permitted for the record right now.',
};

/** The typed refusal for one WORKFLOW.* code; status comes from ERROR_STATUS_MAP. */
export function workflowRefusal(code: ErrorCode): DomainException {
  return new DomainException(
    code,
    WORKFLOW_REFUSAL_MESSAGES[code] ?? 'This action is no longer available.',
  );
}

/**
 * Enforcing-mode admission for an aggregate that has moved off report_only
 * (FR-007). It is pure: it performs no database read or write, so a refusal
 * changes nothing. Call it BEFORE the aggregate write and before
 * recordWorkflowTransition, inside or outside the transaction.
 *
 * - stale or absent base_version   -> WORKFLOW.VERSION.STALE (409)
 * - state outside the closed enum  -> WORKFLOW.STATE.UNKNOWN (422)
 * - from_state does not permit it  -> WORKFLOW.TRANSITION.NOT_ALLOWED (409)
 * - unknown transition / version   -> WORKFLOW.TRANSITION.UNKNOWN /
 *                                     WORKFLOW.VERSION.UNKNOWN (422)
 *
 * The state must be the aggregate's authoritative state column value and the
 * version its authoritative integer version. A timestamp, boolean or any other
 * non-string state, or a non-integer version, is never read as a transition: it
 * is refused as an unknown state or a stale version.
 */
export function enforceWorkflowTransition(
  request: WorkflowTransitionRequest,
): WorkflowTransitionEntry {
  const state: unknown = request.current_state;
  const version: unknown = request.current_version;
  let code: ErrorCode | null = null;
  if (typeof state !== 'string') {
    code = ErrorCode.WORKFLOW_STATE_UNKNOWN;
  } else if (typeof version !== 'number' || !Number.isInteger(version)) {
    code = ErrorCode.WORKFLOW_VERSION_STALE;
  } else {
    const decision = decideWorkflowTransition(
      PUBLISHED_WORKFLOW_CONTRACT,
      WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
      request,
    );
    if (decision.ok) return decision.entry;
    code = decision.code;
  }
  logWorkflowTransition('workflow.transition.refused', {
    transitionId: request.transition_id,
    code,
  });
  throw workflowRefusal(code);
}
