/**
 * FR-007 / US-11.3 (`BP-BLUEPRINT-0336-R03-AC-001`): staged recovery plan.
 *
 * Pure and NON-ACTIVATING. It accepts only the one intended, compatible
 * artifact/profile pair, refuses an incompatible pair or a sequence downgrade
 * (restoring old behaviour needs an admitted successor manifest, ADR-007 s.5),
 * never resurrects a terminal manifest, enables nothing the known-good pair did
 * not already enable, and always retains the known-good trust root until a
 * restoration receipt exists.
 */
import {
  checkPairCompatibility,
  freezeOperationSet,
  isLegalReleaseProfileTransition,
  isOperationSubset,
  isWellFormedArtifact,
  isWellFormedEnvelope,
  PairCompatibilityRefusal,
  ProfileSignatureRefusal,
  ProfileSignatureVerifier,
  ReleaseArtifactProfilePair,
  runSignatureVerifier,
  TERMINAL_RELEASE_PROFILE_STATES,
  VERIFIER_NOT_CONFIGURED,
} from './release-recovery.types';

export type StagedRecoveryRefusal =
  | 'TARGET_MALFORMED'
  | 'KNOWN_GOOD_MISSING_OR_MALFORMED'
  | 'KNOWN_GOOD_INCOMPATIBLE'
  | 'TARGET_TERMINAL_STATE'
  | 'TARGET_STATE_NOT_RECOVERABLE'
  | 'ROLLBACK_REFUSED'
  | 'SEQUENCE_REUSED_BY_DIFFERENT_PROFILE'
  | 'TARGET_ENABLES_NEW_OPERATIONS'
  | 'KNOWN_GOOD_TRUST_ROOT_WOULD_BE_DESTROYED'
  | `INCOMPATIBLE_PAIR:${PairCompatibilityRefusal}`
  | ProfileSignatureRefusal;

export const STAGED_RECOVERY_STEPS = Object.freeze([
  'STAGE_TARGET_BESIDE_KNOWN_GOOD',
  'VERIFY_TARGET_PAIR_IN_STAGING',
  'SWITCH_TRAFFIC_TO_TARGET_PAIR',
  'RECORD_RESTORATION_RECEIPT',
  'RETAIN_KNOWN_GOOD_UNTIL_REVIEWED',
] as const);

export type StagedRecoveryPlan =
  | {
      readonly accepted: false;
      readonly refusal: StagedRecoveryRefusal;
      readonly activates: false;
    }
  | {
      readonly accepted: true;
      readonly target_artifact_digest: string;
      readonly target_profile_id: string;
      readonly target_sequence: number;
      readonly restored_operations: readonly string[];
      readonly steps: typeof STAGED_RECOVERY_STEPS;
      readonly known_good_retained: true;
      readonly known_good_profile_id: string;
      readonly known_good_artifact_digest: string;
      readonly activates: false;
    };

export interface StagedRecoveryOptions {
  readonly verifier?: ProfileSignatureVerifier;
  /** A plan that would retire the known-good pair is always refused. */
  readonly retire_known_good?: boolean;
}

function refuse(refusal: StagedRecoveryRefusal): StagedRecoveryPlan {
  return Object.freeze({
    accepted: false as const,
    refusal,
    activates: false as const,
  });
}

function isWellFormedPair(value: unknown): value is ReleaseArtifactProfilePair {
  if (typeof value !== 'object' || value === null) return false;
  const pair = value as Record<string, unknown>;
  return (
    isWellFormedArtifact(pair.artifact) && isWellFormedEnvelope(pair.profile)
  );
}

export function planStagedRecovery(
  target: unknown,
  knownGood: unknown,
  options: StagedRecoveryOptions = {},
): StagedRecoveryPlan {
  if (!isWellFormedPair(target)) return refuse('TARGET_MALFORMED');
  if (!isWellFormedPair(knownGood)) {
    return refuse('KNOWN_GOOD_MISSING_OR_MALFORMED');
  }
  if (options.retire_known_good === true) {
    return refuse('KNOWN_GOOD_TRUST_ROOT_WOULD_BE_DESTROYED');
  }
  if (checkPairCompatibility(knownGood.artifact, knownGood.profile)) {
    return refuse('KNOWN_GOOD_INCOMPATIBLE');
  }

  const { artifact, profile } = target;
  if (TERMINAL_RELEASE_PROFILE_STATES.includes(profile.state)) {
    return refuse('TARGET_TERMINAL_STATE');
  }
  if (!isLegalReleaseProfileTransition(profile.state, 'ENABLED')) {
    return refuse('TARGET_STATE_NOT_RECOVERABLE');
  }

  const incompatibility = checkPairCompatibility(artifact, profile);
  if (incompatibility) return refuse(`INCOMPATIBLE_PAIR:${incompatibility}`);

  const knownSequence = knownGood.profile.sequence;
  if (profile.sequence < knownSequence) return refuse('ROLLBACK_REFUSED');
  if (
    profile.sequence === knownSequence &&
    profile.profile_id !== knownGood.profile.profile_id
  ) {
    return refuse('SEQUENCE_REUSED_BY_DIFFERENT_PROFILE');
  }
  if (!isOperationSubset(profile.operations, knownGood.profile.operations)) {
    return refuse('TARGET_ENABLES_NEW_OPERATIONS');
  }

  const verdict = runSignatureVerifier(
    options.verifier ?? VERIFIER_NOT_CONFIGURED,
    profile,
  );
  if (!verdict.valid) return refuse(verdict.reason);

  return Object.freeze({
    accepted: true as const,
    target_artifact_digest: artifact.artifact_digest,
    target_profile_id: profile.profile_id,
    target_sequence: profile.sequence,
    restored_operations: freezeOperationSet(profile.operations),
    steps: STAGED_RECOVERY_STEPS,
    known_good_retained: true as const,
    known_good_profile_id: knownGood.profile.profile_id,
    known_good_artifact_digest: knownGood.artifact.artifact_digest,
    activates: false as const,
  });
}
