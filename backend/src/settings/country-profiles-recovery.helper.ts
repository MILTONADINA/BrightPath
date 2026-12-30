/**
 * Feature 11 — FR-007 / US-11.3 (`BP-RELEASE-RECOVERY-001`,
 * `BP-RELEASE-AC-010`, `BP-BLUEPRINT-0336-R03-AC-001`,
 * `BP-BLUEPRINT-0386-R02-AC-001`): runtime wiring of the non-activating
 * release-recovery helpers in `common/release-recovery/` into the country
 * profile admission decision.
 *
 * - A lost activation response is resolved by the same intent identity
 *   (`lost-activation.helper`); an INDETERMINATE resolution denies as an
 *   authority outage and a resolution to any committed state other than
 *   ENABLED denies the operation. Nothing is ever reapplied.
 * - An emergency narrowing (`emergency-path.helper`) can only remove
 *   operations; an emergency record that cannot be decided fails closed.
 * - Every refusal maps to one catalogued release failure
 *   (`failure-catalogue`), which names the detection signal and receipt kind.
 * - While a profile is revoked or suspended, or the control plane is
 *   unavailable, new business effects are denied and only a narrowly
 *   authorized reconciliation of an already-initiated payment is admitted
 *   (`initiated-payment-reconciliation.helper`).
 * - A staged recovery restores only the intended compatible artifact/profile
 *   pair (`staged-recovery.helper`).
 *
 * This file imports nothing from `country-profiles-release.helper.ts` at
 * runtime (that helper imports this one), so there is no import cycle.
 *
 * OPEN QUESTION (FR-007/US-11.3): the feature spec defines no recovery,
 * suspension, emergency-disable or reconciliation HTTP route and ADR-007 still
 * lists recovery and emergency authority as pending owner decisions. No
 * controller route is added; every operator recovery surface stays disabled
 * (deny by default) until a spec row names the route and its authority.
 */
import { DomainException, ErrorCode } from '../common/errors';
import {
  decideEmergencyAction,
  type EmergencyActionRequest,
} from '../common/release-recovery/emergency-path.helper';
import {
  releaseFailureRecord,
  type ReleaseFailureKind,
  type ReleaseFailureRecord,
} from '../common/release-recovery/failure-catalogue';
import {
  decideInitiatedPaymentRecovery,
  type PaymentRecoveryContext,
  type PaymentRecoveryDecision,
  type PaymentRecoveryRequest,
  type ProfileAuthorityCondition,
} from '../common/release-recovery/initiated-payment-reconciliation.helper';
import {
  reconcileLostActivationResponse,
  type LostActivationObservation,
  type LostActivationRequest,
} from '../common/release-recovery/lost-activation.helper';
import {
  planStagedRecovery,
  type StagedRecoveryOptions,
  type StagedRecoveryPlan,
} from '../common/release-recovery/staged-recovery.helper';
import {
  SERVICE_PAUSED_USER_STATE,
  type ReleaseControlPlaneObservation,
  type ReleaseProfileRuntimeState,
} from '../common/release-recovery/release-recovery.types';

/** One byte-identical message per registered code (O-53-4). */
export const RELEASE_OPERATION_DISABLED_MESSAGE =
  'This operation is not available.';
export const RELEASE_AUTHORITY_UNAVAILABLE_MESSAGE =
  'Service paused for this school. Please try again later.';

/** The single registered disabled or unavailable response. */
export function releaseRefusalException(
  authorityUnavailable: boolean,
): DomainException {
  return authorityUnavailable
    ? new DomainException(
        ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
        RELEASE_AUTHORITY_UNAVAILABLE_MESSAGE,
        {
          retryable: true,
          user_state: SERVICE_PAUSED_USER_STATE,
        },
      )
    : new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        RELEASE_OPERATION_DISABLED_MESSAGE,
        {
          retryable: false,
        },
      );
}

/** Recovery facts the release control plane may report beside the profile. */
export interface CountryProfileRecoveryState {
  /** A transition whose response was lost, with the durable record read back. */
  readonly pendingTransition?: {
    readonly request: LostActivationRequest;
    readonly observation: LostActivationObservation | null;
  } | null;
  /** An emergency narrowing in force for this profile/scope. */
  readonly emergencyAction?: EmergencyActionRequest | null;
}

export type CountryProfileRecoveryRefusal =
  | 'ACTIVATION_RESPONSE_INDETERMINATE'
  | 'ACTIVATION_COMMITTED_NOT_ENABLED'
  | 'OPERATION_EMERGENCY_DISABLED'
  | 'EMERGENCY_ACTION_UNDECIDABLE';

export interface CountryProfileRecoveryDenial {
  readonly refusal: CountryProfileRecoveryRefusal;
  readonly authority_unavailable: boolean;
}

/**
 * Recovery-state part of admission. Returns null when the recovery state
 * does not deny `operationId`; ordinary profile admission still runs after.
 */
export function recoveryStateRefusal(
  state: CountryProfileRecoveryState,
  operationId: string,
  now: Date | number,
): CountryProfileRecoveryDenial | null {
  const pending = state.pendingTransition;
  if (pending) {
    const resolution = reconcileLostActivationResponse(
      pending.request,
      pending.observation,
    );
    if (resolution.outcome === 'INDETERMINATE') {
      return {
        refusal: 'ACTIVATION_RESPONSE_INDETERMINATE',
        authority_unavailable: true,
      };
    }
    if (resolution.committed_state !== 'ENABLED') {
      return {
        refusal: 'ACTIVATION_COMMITTED_NOT_ENABLED',
        authority_unavailable: false,
      };
    }
  }
  const emergency = state.emergencyAction;
  if (emergency) {
    const decision = decideEmergencyAction(emergency, now);
    // An emergency record that cannot be decided is never read as "no emergency".
    // A passed review-by instant is refused by the emergency helper: the
    // narrowing stays in force (review required), so this fails closed too.
    if (!decision.accepted) {
      return {
        refusal: 'EMERGENCY_ACTION_UNDECIDABLE',
        authority_unavailable: true,
      };
    }
    if (!decision.remaining_operations.includes(operationId)) {
      return {
        refusal: 'OPERATION_EMERGENCY_DISABLED',
        authority_unavailable: false,
      };
    }
  }
  return null;
}

/** Catalogued release failure for an admission refusal (detection + receipt). */
const REFUSAL_FAILURES: Readonly<Record<string, ReleaseFailureKind>> =
  Object.freeze({
    CONTROL_PLANE_UNKNOWN: 'CONTROL_PLANE_OUTAGE',
    CONTROL_PLANE_UNREACHABLE: 'CONTROL_PLANE_OUTAGE',
    ANTI_ROLLBACK_STATE_UNKNOWN: 'CONTROL_PLANE_OUTAGE',
    RELEASE_PROFILE_SOURCE_ERROR: 'CONTROL_PLANE_OUTAGE',
    PROFILE_NOT_ENABLED: 'SUSPENSION',
    ACTIVATION_COMMITTED_NOT_ENABLED: 'SUSPENSION',
    ACTIVATION_RESPONSE_INDETERMINATE: 'LOST_ACTIVATION_RESPONSE',
    OPERATION_EMERGENCY_DISABLED: 'EMERGENCY_DISABLE',
    EMERGENCY_ACTION_UNDECIDABLE: 'EMERGENCY_DISABLE',
    OPERATION_NOT_IN_PROFILE: 'EMERGENCY_DISABLE',
    SIGNATURE_INVALID: 'MANIFEST_OR_KEY_COMPROMISE',
    SIGNER_REVOKED_OR_UNAUTHORIZED: 'MANIFEST_OR_KEY_COMPROMISE',
    QUORUM_INSUFFICIENT: 'MANIFEST_OR_KEY_COMPROMISE',
    CATALOGUE_DIGEST_MISMATCH: 'CORRUPT_CATALOGUE',
    PROFILE_OPERATIONS_OUTSIDE_CATALOGUE: 'CORRUPT_CATALOGUE',
    ARTIFACT_DIGEST_MISMATCH: 'PARTIAL_DEPLOYMENT',
    ARTIFACT_MISSING_OR_MALFORMED: 'PARTIAL_DEPLOYMENT',
    PROFILE_SCHEMA_INCOMPATIBLE: 'MIGRATION_FAILURE',
    PROFILE_SEQUENCE_NOT_COMMITTED: 'CONFIGURATION_DRIFT',
  });

/**
 * Missing, malformed, expired, rolled-back and unverifiable profiles share the
 * manifest-compromise recovery path (restore a compatible signed version).
 */
export function releaseFailureForRefusal(
  refusal: string | null,
): ReleaseFailureRecord {
  return releaseFailureRecord(
    (refusal && REFUSAL_FAILURES[refusal]) || 'MANIFEST_OR_KEY_COMPROMISE',
  );
}

/** Authority condition of the active profile, as the payment fence sees it. */
export function countryProfileAuthorityCondition(
  profileState: ReleaseProfileRuntimeState | null,
  controlPlane: ReleaseControlPlaneObservation | null,
  operationListed: boolean,
): ProfileAuthorityCondition {
  // Control-plane unavailability is never a healthy profile.
  if (!controlPlane || controlPlane.status !== 'REACHABLE')
    return 'CONTROL_PLANE_UNAVAILABLE';
  if (profileState === 'REVOKED') return 'PROFILE_REVOKED';
  if (profileState !== 'ENABLED') return 'PROFILE_SUSPENDED';
  if (!operationListed) return 'OPERATION_METADATA_REMOVED';
  return 'ACTIVE';
}

/**
 * Narrow predicate (`BP-BLUEPRINT-0386-R02-AC-001`): true only for an
 * authorized reconciliation of an already-initiated payment while the profile
 * is fenced. A new business effect is never admitted here, and a healthy
 * profile defers to ordinary admission (returns false: this predicate grants
 * nothing then). The reconciliation allowlist is empty until LB-09.
 */
export function admitsInitiatedPaymentReconciliation(
  request: PaymentRecoveryRequest,
  context: PaymentRecoveryContext,
): boolean {
  return (
    decideInitiatedPaymentRecovery(request, context).outcome ===
    'RECONCILIATION_ALLOWED'
  );
}

/** Throws the registered disabled/unavailable response unless reconciliation is allowed. */
export function assertInitiatedPaymentReconciliation(
  request: PaymentRecoveryRequest,
  context: PaymentRecoveryContext,
): Extract<PaymentRecoveryDecision, { outcome: 'RECONCILIATION_ALLOWED' }> {
  const decision = decideInitiatedPaymentRecovery(request, context);
  if (decision.outcome === 'RECONCILIATION_ALLOWED') return decision;
  throw releaseRefusalException(
    context?.condition === 'CONTROL_PLANE_UNAVAILABLE',
  );
}

/**
 * Staged recovery decision (`BP-BLUEPRINT-0336-R03-AC-001`): only a
 * compatible artifact/profile pair that enables nothing the known-good pair
 * did not can ever be restored. The plan is non-activating.
 */
export function decideCountryProfileStagedRecovery(
  target: unknown,
  knownGood: unknown,
  options: StagedRecoveryOptions = {},
): StagedRecoveryPlan {
  return planStagedRecovery(target, knownGood, options);
}

/** Throws the registered response for any refused staged recovery. */
export function assertCountryProfileStagedRecovery(
  target: unknown,
  knownGood: unknown,
  options: StagedRecoveryOptions = {},
): Extract<StagedRecoveryPlan, { accepted: true }> {
  const plan = planStagedRecovery(target, knownGood, options);
  if (plan.accepted) return plan;
  const unavailable =
    plan.refusal === 'VERIFIER_NOT_CONFIGURED' ||
    plan.refusal === 'VERIFIER_ERROR';
  throw releaseRefusalException(unavailable);
}
