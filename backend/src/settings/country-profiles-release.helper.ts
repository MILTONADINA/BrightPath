/**
 * Feature 11 — FR-007 / US-11.3 (`BP-RELEASE-RECOVERY-001`): adapts the
 * ACTIVE RELEASE PROFILE to the non-activating release-recovery helpers in
 * `common/release-recovery/` and turns their decision into the single
 * registered disabled-operation response (O-53-4, DC-5).
 *
 * API table: `PUT /settings/country-profile` requires the profile to be
 * "permitted by the active release profile"; `PUT /platform/country-profiles/:code`
 * is the same release boundary for the platform catalogue write.
 *
 * ADR-007 (signed operation-level release authority) is PROPOSED, not
 * accepted. Until it is, there is no signed profile store, no anti-rollback
 * store and no signature verifier: the only source this file ships reports
 * no profile, an UNKNOWN control plane and `VERIFIER_NOT_CONFIGURED`, so every
 * decision denies. Control-plane unavailability is never treated as healthy.
 * Nothing here holds key material, picks an algorithm, names a signer or can
 * enable an operation.
 *
 * The check runs BEFORE any domain read (features/README cross-spec item:
 * "answers the single registered disabled-operation response before any
 * domain read"). Every denial is logged without payload.
 */
import { Logger } from '@nestjs/common';
import type { DomainException } from '../common/errors';
import {
  evaluateExecutableOperations,
  isOperationExecutable,
  type ProfileAdmissionDecision,
  type ProfileAdmissionRefusal,
} from '../common/release-recovery/profile-admission.helper';
import {
  PROFILE_INVALID_OR_EXPIRED_TOTAL,
  PROFILE_ROLLBACK_REFUSED_TOTAL,
  SERVICE_PAUSED_USER_STATE,
  VERIFIER_NOT_CONFIGURED,
  type ProfileSignatureVerifier,
  type ReleaseControlPlaneObservation,
  type ReleaseRecoveryMetricName,
} from '../common/release-recovery/release-recovery.types';
import {
  recoveryStateRefusal,
  releaseFailureForRefusal,
  releaseRefusalException,
  type CountryProfileRecoveryRefusal,
  type CountryProfileRecoveryState,
} from './country-profiles-recovery.helper';

/**
 * Working operation keys for the two feature-11 effectful routes. They equal
 * the capability ids because LB-09 has not yet assigned
 * `catalogue_operation_id`s; when it does, only this table changes.
 */
export const COUNTRY_PROFILE_RELEASE_OPERATIONS = Object.freeze({
  SELECT: 'settings.country_profile.select',
  CATALOGUE_PUBLISH: 'platform.country_profile.publish',
} as const);

export type CountryProfileReleaseOperation =
  (typeof COUNTRY_PROFILE_RELEASE_OPERATIONS)[keyof typeof COUNTRY_PROFILE_RELEASE_OPERATIONS];

/**
 * What the release control plane reports at one instant (all untrusted),
 * including any lost activation response or emergency narrowing (FR-007).
 */
export interface ActiveReleaseProfileSnapshot extends CountryProfileRecoveryState {
  /** The active signed profile envelope, or null when none is held. */
  readonly envelope: unknown;
  /** The running artifact's descriptor and build-time catalogue. */
  readonly artifact: unknown;
  readonly controlPlane: ReleaseControlPlaneObservation | null;
  readonly verifier: ProfileSignatureVerifier;
}

export type ActiveReleaseProfileSource = () => ActiveReleaseProfileSnapshot;

/**
 * The only source shipped while ADR-007 is unaccepted (feature 15 owns the
 * real store). It is frozen and has no environment switch.
 */
export const RELEASE_PROFILE_SOURCE_NOT_CONFIGURED: ActiveReleaseProfileSource =
  Object.freeze(
    (): ActiveReleaseProfileSnapshot =>
      Object.freeze({
        envelope: null,
        artifact: null,
        controlPlane: Object.freeze({
          status: 'UNKNOWN' as const,
          anti_rollback_high_water_mark: null,
        }),
        verifier: VERIFIER_NOT_CONFIGURED,
      }),
  );

export type CountryProfileReleaseRefusal =
  | ProfileAdmissionRefusal
  | CountryProfileRecoveryRefusal
  | 'OPERATION_NOT_IN_PROFILE'
  | 'RELEASE_PROFILE_SOURCE_ERROR';

export interface CountryProfileReleaseVerdict {
  readonly operation_id: string;
  readonly executable: boolean;
  readonly refusal: CountryProfileReleaseRefusal | null;
  /** True while the release authority itself cannot answer (503, retryable). */
  readonly authority_unavailable: boolean;
  readonly metric: ReleaseRecoveryMetricName | null;
  readonly user_state: typeof SERVICE_PAUSED_USER_STATE | null;
  /** This adapter never activates anything. */
  readonly activates: false;
}

/** Refusals that mean the authority, not the operation, is unavailable. */
const AUTHORITY_UNAVAILABLE_REFUSALS: ReadonlySet<CountryProfileReleaseRefusal> =
  new Set<CountryProfileReleaseRefusal>([
    'PROFILE_MISSING',
    'CONTROL_PLANE_UNKNOWN',
    'CONTROL_PLANE_UNREACHABLE',
    'ANTI_ROLLBACK_STATE_UNKNOWN',
    'CLOCK_UNAVAILABLE',
    'VERIFIER_NOT_CONFIGURED',
    'VERIFIER_ERROR',
    'RELEASE_PROFILE_SOURCE_ERROR',
    'ACTIVATION_RESPONSE_INDETERMINATE',
    'EMERGENCY_ACTION_UNDECIDABLE',
  ]);

function isAuthorityUnavailable(
  refusal: CountryProfileReleaseRefusal,
  snapshot: ActiveReleaseProfileSnapshot | null,
): boolean {
  if (AUTHORITY_UNAVAILABLE_REFUSALS.has(refusal)) return true;
  // An unhealthy control plane or an unconfigured verifier makes every
  // refusal an authority outage, whichever refusal was reported first.
  if (!snapshot || !snapshot.controlPlane) return true;
  if (snapshot.controlPlane.status !== 'REACHABLE') return true;
  return snapshot.verifier === VERIFIER_NOT_CONFIGURED;
}

function denied(
  operationId: string,
  refusal: CountryProfileReleaseRefusal,
  snapshot: ActiveReleaseProfileSnapshot | null,
): CountryProfileReleaseVerdict {
  return Object.freeze({
    operation_id: operationId,
    executable: false,
    refusal,
    authority_unavailable: isAuthorityUnavailable(refusal, snapshot),
    metric:
      refusal === 'PROFILE_ROLLBACK_REFUSED'
        ? PROFILE_ROLLBACK_REFUSED_TOTAL
        : PROFILE_INVALID_OR_EXPIRED_TOTAL,
    user_state: SERVICE_PAUSED_USER_STATE,
    activates: false as const,
  });
}

function readSnapshot(
  source: ActiveReleaseProfileSource,
): ActiveReleaseProfileSnapshot | null {
  try {
    const snapshot = source() as unknown;
    if (typeof snapshot !== 'object' || snapshot === null) return null;
    const s = snapshot as Partial<ActiveReleaseProfileSnapshot>;
    if (typeof s.verifier !== 'function') return null;
    return snapshot as ActiveReleaseProfileSnapshot;
  } catch {
    return null;
  }
}

/**
 * Pure decision: is `operationId` executable under the active release profile
 * at `now`? A missing, expired, not-yet-effective, invalidly signed,
 * rolled-back, schema- or catalogue-incompatible profile, an unreachable or
 * unknown control plane, a failing source, or a profile that does not list
 * the operation all deny.
 */
export function evaluateCountryProfileRelease(
  operationId: string,
  now: Date | number,
  source: ActiveReleaseProfileSource = RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
): CountryProfileReleaseVerdict {
  const snapshot = readSnapshot(source);
  if (!snapshot) {
    return denied(operationId, 'RELEASE_PROFILE_SOURCE_ERROR', null);
  }
  // Lost activation responses and emergency narrowing are decided first:
  // neither can ever widen what ordinary admission would allow.
  const recoveryDenial = recoveryStateRefusal(snapshot, operationId, now);
  if (recoveryDenial) {
    return denied(operationId, recoveryDenial.refusal, snapshot);
  }
  const decision: ProfileAdmissionDecision = evaluateExecutableOperations(
    snapshot.envelope,
    snapshot.artifact,
    now,
    snapshot.verifier,
    snapshot.controlPlane,
  );
  if (!decision.admitted) {
    return denied(operationId, decision.refusal, snapshot);
  }
  if (!isOperationExecutable(decision, operationId)) {
    return denied(operationId, 'OPERATION_NOT_IN_PROFILE', snapshot);
  }
  return Object.freeze({
    operation_id: operationId,
    executable: true,
    refusal: null,
    authority_unavailable: false,
    metric: null,
    user_state: null,
    activates: false as const,
  });
}

/** Maps a denial to the single registered disabled-operation response. */
export function countryProfileReleaseException(
  verdict: CountryProfileReleaseVerdict,
): DomainException {
  return releaseRefusalException(verdict.authority_unavailable);
}

/**
 * Throws the registered release response unless `operationId` is executable.
 * Logs operation id, refusal and metric name only: never tenant data,
 * payload, profile contents or signatures.
 */
export function assertCountryProfileOperationReleased(
  logger: Pick<Logger, 'warn'>,
  operationId: CountryProfileReleaseOperation,
  now: Date | number = Date.now(),
  source: ActiveReleaseProfileSource = RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
): void {
  const verdict = evaluateCountryProfileRelease(operationId, now, source);
  if (verdict.executable) return;
  logger.warn(
    `release.operation.denied operation=${operationId} refusal=${verdict.refusal} ` +
      `metric=${verdict.metric} authority_unavailable=${verdict.authority_unavailable} ` +
      `failure=${releaseFailureForRefusal(verdict.refusal).failure}`,
  );
  throw countryProfileReleaseException(verdict);
}
