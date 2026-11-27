import {
  FILE_CONTENT_POLICY_APPROVED,
  FILE_CONTENT_POLICY_VERSION,
} from './file-lifecycle-policy';
import {
  canTransitionFileObject,
  FileObjectState,
  FileObjectStates,
} from './file-object-state';
import {
  FileScanOutcome,
  INCONCLUSIVE_SCAN_OUTCOMES,
  REJECTING_SCAN_OUTCOMES,
} from './file-scanner.adapter';

export type FileScanHoldReason =
  | 'NOT_QUARANTINED'
  | 'STALE_POLICY'
  | 'POLICY_UNAPPROVED'
  | 'INCONCLUSIVE'
  | 'CONFLICTING_EVIDENCE'
  | 'DUPLICATE_RESULT';

export type FileScanDecision =
  | { kind: 'transition'; to: FileObjectState }
  | { kind: 'hold'; reason: FileScanHoldReason };

export interface FileScanDecisionInput {
  state: string;
  outcome: FileScanOutcome;
  policyVersion: string;
  /** Outcomes already recorded for this object under the same policy. */
  priorOutcomes: readonly FileScanOutcome[];
  currentPolicyVersion?: string;
  policyApproved?: boolean;
}

/**
 * FR-012 decision table (pure). Only ONE authorized, conclusive CLEAN result
 * under the current, approved content-policy version, with no disagreeing
 * evidence, moves QUARANTINED -> USABLE. Malicious or unsupported content
 * rejects. Timeout, outage, error, stale policy, duplicate and conflicting
 * evidence hold the object where it is; nothing here can ever produce USABLE
 * from RESERVED or move a REJECTED object.
 */
export function decideFileScan(input: FileScanDecisionInput): FileScanDecision {
  const currentPolicy =
    input.currentPolicyVersion ?? FILE_CONTENT_POLICY_VERSION;
  const approved = input.policyApproved ?? FILE_CONTENT_POLICY_APPROVED;

  if (input.state !== FileObjectStates.QUARANTINED) {
    return { kind: 'hold', reason: 'NOT_QUARANTINED' };
  }
  if (input.policyVersion !== currentPolicy) {
    return { kind: 'hold', reason: 'STALE_POLICY' };
  }
  if (INCONCLUSIVE_SCAN_OUTCOMES.includes(input.outcome)) {
    return { kind: 'hold', reason: 'INCONCLUSIVE' };
  }

  const priorRejecting = input.priorOutcomes.some((o) =>
    REJECTING_SCAN_OUTCOMES.includes(o),
  );
  const priorClean = input.priorOutcomes.includes('CLEAN');

  if (REJECTING_SCAN_OUTCOMES.includes(input.outcome)) {
    // A rejection after a clean result is disagreement: rejecting is the safe
    // direction and QUARANTINED -> REJECTED is a declared edge.
    return transitionTo(input.state, FileObjectStates.REJECTED);
  }

  // outcome === 'CLEAN'
  if (priorRejecting) return { kind: 'hold', reason: 'CONFLICTING_EVIDENCE' };
  if (!approved) return { kind: 'hold', reason: 'POLICY_UNAPPROVED' };
  if (priorClean) return { kind: 'hold', reason: 'DUPLICATE_RESULT' };
  return transitionTo(input.state, FileObjectStates.USABLE);
}

function transitionTo(from: string, to: FileObjectState): FileScanDecision {
  return canTransitionFileObject(from, to)
    ? { kind: 'transition', to }
    : { kind: 'hold', reason: 'NOT_QUARANTINED' };
}
