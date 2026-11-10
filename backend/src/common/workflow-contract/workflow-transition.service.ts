import { Injectable, Logger } from '@nestjs/common';
import {
  decideWorkflowBinding,
  decideWorkflowTransition,
  type WorkflowTransitionRequest,
} from '../graph-workflow-contract-policy-helper';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
  WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
} from './workflow-contract.registry';
import type { WorkflowTransitionEntry } from './workflow-contract.types';

const GENERIC_MESSAGES: Partial<Record<ErrorCode, string>> = {
  [ErrorCode.WORKFLOW_TRANSITION_UNKNOWN]:
    'This action is no longer available.',
  [ErrorCode.WORKFLOW_STATE_UNKNOWN]: 'This action is no longer available.',
  [ErrorCode.WORKFLOW_VERSION_UNKNOWN]: 'This action is no longer available.',
  [ErrorCode.WORKFLOW_VERSION_STALE]:
    'This record changed. Reload and try again.',
  [ErrorCode.WORKFLOW_TRANSITION_NOT_ALLOWED]:
    'This action is not permitted for the record right now.',
};

/** Unknown values always fail closed; only state/version checks can be report-only. */
const ALWAYS_ENFORCED = new Set<ErrorCode>([
  ErrorCode.WORKFLOW_TRANSITION_UNKNOWN,
  ErrorCode.WORKFLOW_VERSION_UNKNOWN,
]);

/**
 * Server-side admission of one aggregate transition (FR-007). A refusal is a
 * typed DomainException with no details (never the state graph, never an id)
 * and performs no database write.
 */
@Injectable()
export class WorkflowTransitionService {
  private readonly logger = new Logger(WorkflowTransitionService.name);

  /** Guard-time check: the handler's bound id and the optional version pin. */
  assertBound(
    transitionId: string,
    assertedContractVersion?: string,
  ): WorkflowTransitionEntry {
    const decision = decideWorkflowBinding(
      PUBLISHED_WORKFLOW_CONTRACT,
      WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
      transitionId,
      assertedContractVersion,
    );
    if (!decision.ok) throw this.refusal(decision.code, transitionId);
    return decision.entry;
  }

  /** Service-time check against the aggregate's authoritative state and version. */
  admit(request: WorkflowTransitionRequest): WorkflowTransitionEntry | null {
    const decision = decideWorkflowTransition(
      PUBLISHED_WORKFLOW_CONTRACT,
      WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
      request,
    );
    if (decision.ok) return decision.entry;
    const entry = PUBLISHED_WORKFLOW_CONTRACT.transitions.find(
      (candidate) => candidate.transition_id === request.transition_id,
    );
    if (
      entry?.enforcement === 'report_only' &&
      !ALWAYS_ENFORCED.has(decision.code)
    ) {
      this.logger.warn(
        `workflow.transition.report_only code=${decision.code} transition=${request.transition_id}`,
      );
      return null;
    }
    throw this.refusal(decision.code, request.transition_id);
  }

  private refusal(code: ErrorCode, transitionId: string): DomainException {
    // Ids only; no payload, no tenant or principal identifier (rule 8).
    this.logger.warn(
      `workflow.transition.refused code=${code} transition=${transitionId}`,
    );
    return new DomainException(
      code,
      GENERIC_MESSAGES[code] ?? 'This action is no longer available.',
    );
  }
}
