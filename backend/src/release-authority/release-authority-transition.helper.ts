/**
 * ADR-007 section 5 / RELEASE-AUTH-AC-003 (INV-AUTHZ-042): pure transition
 * decision and identifier binding for the durable release-authority store.
 * The edge table is the single TS source shared with feature 15
 * (RELEASE_ACTIVATION_EDGES); the SQL copy in the migration is asserted equal.
 */
import { Prisma } from '@prisma/client';
import {
  isAllowedReleaseActivationTransition,
  isReleaseActivationState,
  isTerminalReleaseActivationState,
  type ReleaseActivationState,
} from '../release-activation/release-activation-states';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
} from './release-authority.types';

export interface TransitionRequest {
  target_key: string;
  manifest_digest: string;
  from: ReleaseActivationState;
  to: ReleaseActivationState;
  expected_row_version: number;
  /** Stable logical intent; a retry of a lost response reuses it. */
  intent_id: string;
  /** Per-attempt transport identity; never a replay key. */
  request_id: string;
  /** Audit attribution only; never an authorization (review F4). */
  actor_ref: string;
  /** Signed WIDEN owner receipt; required for widening edges. */
  owner_receipt?: string | null;
  /** Signed ANTI_ROLLBACK owner receipt; required to enable a lower sequence. */
  anti_rollback_receipt?: string | null;
  /** Recovery is a distinct intent and always needs anti-rollback approval. */
  recovery?: boolean;
}

export type TransitionRefusal =
  | 'TAGGED_SCOPE_MISMATCH'
  | 'FORBIDDEN_EDGE'
  | 'TERMINAL_STATE'
  | 'COHORT_CANNOT_BE_BASELINE'
  | 'NOT_ADMITTED'
  | 'CAS_CONFLICT'
  | 'FENCE_MISSING'
  | 'CLOCK_ROLLBACK'
  | 'INTENT_CONFLICT'
  | 'OWNER_RECEIPT_REQUIRED'
  | 'SEQUENCE_ROLLBACK'
  /** ADR-007 Amendment 4 ruling R1: no unspent step-up bound to this transition. */
  | 'OPERATOR_SESSION_REQUIRED';

export type TransitionOutcome =
  | {
      outcome: 'COMMITTED' | 'REPLAYED';
      state: ReleaseActivationState;
      generation: bigint;
      effect_id: string;
    }
  | { outcome: 'REFUSED'; code: TransitionRefusal }
  /** Failure before any write could commit: nothing to reconcile. */
  | { outcome: 'UNAVAILABLE' }
  /** A commit may have happened and could not be proven: look up by intent. */
  | { outcome: 'INDETERMINATE'; intent_id: string };

/** Typed pre-commit refusal thrown inside the transaction to roll it back. */
export class TransitionRefused extends Error {
  constructor(readonly code: TransitionRefusal) {
    super(code);
  }
}

export function decideTransition(
  from: unknown,
  to: unknown,
  cohortId: string | null,
): TransitionRefusal | null {
  if (!isReleaseActivationState(from) || !isReleaseActivationState(to))
    return 'FORBIDDEN_EDGE';
  if (isTerminalReleaseActivationState(from)) return 'TERMINAL_STATE';
  if (!isAllowedReleaseActivationTransition(from, to)) return 'FORBIDDEN_EDGE';
  if (cohortId !== null && (to === 'ENABLED' || to === 'SUSPENDED'))
    return 'COHORT_CANNOT_BE_BASELINE';
  return null;
}

/**
 * ADR-007 section 6, T3 (iii): "a cohort manifest's `DISABLED → STAGED`
 * transition is refused unless the baseline of the same deployment target is
 * `ENABLED` at that moment." Recovery is a DISABLED -> STAGED intent too.
 */
export function requiresEnabledBaseline(
  from: ReleaseActivationState,
  to: ReleaseActivationState,
  cohortId: string | null,
): boolean {
  return cohortId !== null && from === 'DISABLED' && to === 'STAGED';
}

/**
 * The order check over durable state read inside the transaction: one body per
 * ENABLED cohort-free activation of the target, each re-verified under the
 * live boot policy (null when its stored bytes do not verify). Absent,
 * ambiguous, corrupt or stale refuses ("Missing, corrupt, stale or ambiguous
 * authority denies the dependent operation"); the baseline must carry this
 * exact deployment-target key (section 6, first bullet).
 */
export function baselineOrderRefusal(
  targetKey: string,
  baselines: readonly (ProfileManifestBody | null)[],
  now: Date,
): TransitionRefusal | null {
  const body = baselines.length === 1 ? baselines[0] : null;
  if (!body || body.cohort !== null) return 'FORBIDDEN_EDGE';
  if (deploymentTargetKey(body.target) !== targetKey) return 'FORBIDDEN_EDGE';
  // T1: the baseline is PUBLICATION-scoped with this target's key as its value.
  if (
    body.scope.kind !== 'PUBLICATION' ||
    body.scope.publication_id !== targetKey
  )
    return 'FORBIDDEN_EDGE';
  const from = Date.parse(body.effective_from);
  const to = Date.parse(body.effective_to);
  const current =
    Number.isFinite(from) &&
    Number.isFinite(to) &&
    from <= now.getTime() &&
    now.getTime() < to;
  return current ? null : 'FORBIDDEN_EDGE';
}

/** Canonical semantic-request digest (ADR-007 section 1). */
export function transitionRequestDigest(r: TransitionRequest): string {
  return sha256Digest(
    canonicalJson({
      actor_ref: r.actor_ref,
      target_key: r.target_key,
      manifest_digest: r.manifest_digest,
      from: r.from,
      to: r.to,
      expected_row_version: r.expected_row_version,
      ...(r.recovery ? { recovery: true } : {}),
    }),
  );
}

/**
 * Opaque replay key bound to operation + intent + actor + scope + semantic
 * digest; it can never equal an intent, request or effect identifier.
 */
export function transitionIdempotencyKey(r: TransitionRequest): string {
  return sha256Digest(
    canonicalJson({
      catalogue_operation_id: r.recovery
        ? 'control-plane:release-authority.recover'
        : 'control-plane:release-authority.transition',
      intent_id: r.intent_id,
      actor_ref: r.actor_ref,
      target_key: r.target_key,
      request_digest: transitionRequestDigest(r),
    }),
  );
}

/** Errors the database raises BEFORE commit: the transaction rolled back. */
export function isPreCommitFailure(
  error: unknown,
): TransitionRefusal | 'UNAVAILABLE' | null {
  if (error instanceof TransitionRefused) return error.code;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2034') return 'CAS_CONFLICT';
    if (error.code === 'P2002') return 'INTENT_CONFLICT';
    return 'UNAVAILABLE';
  }
  return null;
}
