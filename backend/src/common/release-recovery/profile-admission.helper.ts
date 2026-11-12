/**
 * FR-007 / US-11.3 (`BP-RELEASE-RECOVERY-001`, `BP-BLUEPRINT-0336-R03-AC-001`).
 *
 * Pure, NON-ACTIVATING decision: which catalogue operations a profile would let
 * execute on one artifact at one instant. It is not wired into
 * `ReleaseAdmissionGuard` (ADR-007 is PROPOSED; activation belongs to features
 * 15 and 53). A missing, expired, invalidly signed, rolled-back,
 * schema-incompatible or catalogue-mismatched profile, and an unreachable or
 * unknown control plane, all yield no executable operation and the honest
 * `SERVICE_PAUSED` user state. A valid profile only ever yields a subset of the
 * artifact's catalogue.
 */
import {
  checkPairCompatibility,
  freezeOperationSet,
  isWellFormedArtifact,
  isWellFormedEnvelope,
  NO_EXECUTABLE_OPERATIONS,
  parseInstant,
  PROFILE_INVALID_OR_EXPIRED_TOTAL,
  PROFILE_ROLLBACK_REFUSED_TOTAL,
  ProfileSignatureVerifier,
  ReleaseArtifactDescriptor,
  ReleaseControlPlaneObservation,
  ReleaseRecoveryMetricName,
  runSignatureVerifier,
  SERVICE_PAUSED_USER_STATE,
  VERIFIER_NOT_CONFIGURED,
  PairCompatibilityRefusal,
  ProfileSignatureRefusal,
} from './release-recovery.types';

export type ProfileAdmissionRefusal =
  | 'PROFILE_MISSING'
  | 'PROFILE_MALFORMED'
  | 'ARTIFACT_MISSING_OR_MALFORMED'
  | 'CONTROL_PLANE_UNREACHABLE'
  | 'CONTROL_PLANE_UNKNOWN'
  | 'ANTI_ROLLBACK_STATE_UNKNOWN'
  | 'PROFILE_NOT_ENABLED'
  | 'PROFILE_NOT_YET_EFFECTIVE'
  | 'PROFILE_EXPIRED'
  | 'PROFILE_ROLLBACK_REFUSED'
  | 'PROFILE_SEQUENCE_NOT_COMMITTED'
  | 'CLOCK_UNAVAILABLE'
  | PairCompatibilityRefusal
  | ProfileSignatureRefusal;

export type ProfileAdmissionDecision =
  | {
      readonly admitted: false;
      readonly refusal: ProfileAdmissionRefusal;
      readonly executable_operations: readonly string[];
      readonly user_state: typeof SERVICE_PAUSED_USER_STATE;
      readonly metric: ReleaseRecoveryMetricName;
      /** This helper never activates anything. */
      readonly activates: false;
    }
  | {
      readonly admitted: true;
      readonly executable_operations: readonly string[];
      readonly profile_id: string;
      readonly sequence: number;
      readonly verifier_ref: string;
      readonly activates: false;
    };

function refuse(refusal: ProfileAdmissionRefusal): ProfileAdmissionDecision {
  return Object.freeze({
    admitted: false as const,
    refusal,
    executable_operations: NO_EXECUTABLE_OPERATIONS,
    user_state: SERVICE_PAUSED_USER_STATE,
    metric:
      refusal === 'PROFILE_ROLLBACK_REFUSED'
        ? PROFILE_ROLLBACK_REFUSED_TOTAL
        : PROFILE_INVALID_OR_EXPIRED_TOTAL,
    activates: false as const,
  });
}

/**
 * Order matters only for which refusal is reported; every refusal yields the
 * same empty operation set. The verifier is called last so an untrusted
 * envelope that already fails a cheap structural check never reaches it.
 */
export function evaluateExecutableOperations(
  envelope: unknown,
  artifact: unknown,
  now: Date | number,
  verifier: ProfileSignatureVerifier = VERIFIER_NOT_CONFIGURED,
  controlPlane: ReleaseControlPlaneObservation | null | undefined = null,
): ProfileAdmissionDecision {
  if (envelope === null || envelope === undefined) {
    return refuse('PROFILE_MISSING');
  }
  if (!isWellFormedEnvelope(envelope)) return refuse('PROFILE_MALFORMED');
  if (!isWellFormedArtifact(artifact)) {
    return refuse('ARTIFACT_MISSING_OR_MALFORMED');
  }

  // Control-plane unavailability is never a healthy profile.
  if (!controlPlane || controlPlane.status === 'UNKNOWN') {
    return refuse('CONTROL_PLANE_UNKNOWN');
  }
  if (controlPlane.status !== 'REACHABLE') {
    return refuse('CONTROL_PLANE_UNREACHABLE');
  }
  const highWater = controlPlane.anti_rollback_high_water_mark;
  if (!Number.isSafeInteger(highWater) || (highWater as number) < 0) {
    return refuse('ANTI_ROLLBACK_STATE_UNKNOWN');
  }

  if (envelope.state !== 'ENABLED') return refuse('PROFILE_NOT_ENABLED');

  const nowMs = now instanceof Date ? now.getTime() : now;
  if (!Number.isFinite(nowMs)) return refuse('CLOCK_UNAVAILABLE');
  const effectiveFrom = parseInstant(envelope.effective_from) as number;
  const expiresAt = parseInstant(envelope.expires_at) as number;
  if (nowMs < effectiveFrom) return refuse('PROFILE_NOT_YET_EFFECTIVE');
  if (nowMs >= expiresAt) return refuse('PROFILE_EXPIRED');

  if (envelope.sequence < (highWater as number)) {
    return refuse('PROFILE_ROLLBACK_REFUSED');
  }
  if (envelope.sequence > (highWater as number)) {
    // A higher sequence the control plane has not committed is not yet authority.
    return refuse('PROFILE_SEQUENCE_NOT_COMMITTED');
  }

  const incompatibility = checkPairCompatibility(
    artifact as ReleaseArtifactDescriptor,
    envelope,
  );
  if (incompatibility) return refuse(incompatibility);

  const verdict = runSignatureVerifier(verifier, envelope);
  if (!verdict.valid) return refuse(verdict.reason);

  // Intersect again so the result can never exceed the artifact catalogue,
  // even if a future edit loosens checkPairCompatibility.
  const catalogue = new Set(
    (artifact as ReleaseArtifactDescriptor).catalogue_operation_ids,
  );
  return Object.freeze({
    admitted: true as const,
    executable_operations: freezeOperationSet(
      envelope.operations.filter((operation) => catalogue.has(operation)),
    ),
    profile_id: envelope.profile_id,
    sequence: envelope.sequence,
    verifier_ref: verdict.verifier_ref,
    activates: false as const,
  });
}

/** True only for an admitted decision that names `operationId`. */
export function isOperationExecutable(
  decision: ProfileAdmissionDecision,
  operationId: string,
): boolean {
  return (
    decision.admitted === true &&
    decision.executable_operations.includes(operationId)
  );
}
