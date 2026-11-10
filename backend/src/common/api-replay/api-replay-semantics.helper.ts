/**
 * BPB-API-REPLAY FR-009 / US-56.4 — replay follows the declared semantic.
 *
 * Every replay class carries its own duplicate, retry and reconcile policy. The
 * decision takes the semantic and the durable row state, never an HTTP method,
 * so no method-wide "retry every POST" path can exist here.
 */
import type { ReplaySemantic } from '../graph-api-replay-policy-helper';

export type StoredReplayState =
  'PENDING' | 'COMPLETED' | 'INDETERMINATE' | 'RECONCILED';

export type ReplayAction =
  | 'RETURN_STORED'
  | 'IN_PROGRESS'
  | 'RECONCILE'
  | 'CONFLICT';

export interface ReplaySemanticPolicy {
  /** Same key + same digest after completion. */
  readonly duplicate: 'RETURN_STORED' | 'RECONCILE';
  /** Same key + different digest. */
  readonly differentDigest: 'CONFLICT';
  /** The operation must name authoritative base versions in its digest. */
  readonly requiresBaseVersions: boolean;
  /** A lost response is reconciled before any client retry. */
  readonly reconcileBeforeRetry: boolean;
}

export const REPLAY_SEMANTIC_POLICIES: Readonly<
  Record<ReplaySemantic, ReplaySemanticPolicy>
> = {
  CREATE: {
    duplicate: 'RETURN_STORED',
    differentDigest: 'CONFLICT',
    requiresBaseVersions: false,
    reconcileBeforeRetry: false,
  },
  AGGREGATE_REPLACE: {
    duplicate: 'RETURN_STORED',
    differentDigest: 'CONFLICT',
    requiresBaseVersions: true,
    reconcileBeforeRetry: false,
  },
  APPEND: {
    duplicate: 'RETURN_STORED',
    differentDigest: 'CONFLICT',
    requiresBaseVersions: false,
    reconcileBeforeRetry: true,
  },
  STATE_TRANSITION: {
    duplicate: 'RETURN_STORED',
    differentDigest: 'CONFLICT',
    requiresBaseVersions: true,
    reconcileBeforeRetry: true,
  },
  FILE_TRANSFER: {
    duplicate: 'RETURN_STORED',
    differentDigest: 'CONFLICT',
    requiresBaseVersions: false,
    reconcileBeforeRetry: false,
  },
  PROVIDER_EFFECT: {
    duplicate: 'RECONCILE',
    differentDigest: 'CONFLICT',
    requiresBaseVersions: false,
    reconcileBeforeRetry: true,
  },
};

/**
 * What a request presenting an existing identity receives. A PENDING row means
 * a racing holder; INDETERMINATE is never inferred to be "did not run".
 */
export function replayActionFor(
  semantic: ReplaySemantic,
  stored: { state: StoredReplayState; digestMatches: boolean },
): ReplayAction {
  if (!stored.digestMatches) {
    return REPLAY_SEMANTIC_POLICIES[semantic].differentDigest;
  }
  switch (stored.state) {
    case 'PENDING':
      return 'IN_PROGRESS';
    case 'INDETERMINATE':
      return 'RECONCILE';
    case 'COMPLETED':
    case 'RECONCILED':
      return REPLAY_SEMANTIC_POLICIES[semantic].duplicate;
  }
}

/** Base versions must be bound for replace and transition classes. */
export function baseVersionsSatisfied(
  semantic: ReplaySemantic,
  baseVersions: Readonly<Record<string, string | number>> | undefined,
): boolean {
  if (!REPLAY_SEMANTIC_POLICIES[semantic].requiresBaseVersions) return true;
  return !!baseVersions && Object.keys(baseVersions).length > 0;
}
