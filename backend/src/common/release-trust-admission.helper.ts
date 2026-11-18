import {
  decideReleaseAdmission,
  type ReleaseAdmissionDecision,
  type ReleaseAdmissionState,
} from './release-operation-admission';

/**
 * Release trust admission inputs (feature 08 FR-006, BP-RELEASE-AC-001,
 * INV-AUTHZ-028). Pure: builds the fail-closed admission state from what the
 * caller read, then asks the one decision function. Nothing here reads a
 * store, an environment variable or a request, and nothing defaults to
 * admitted.
 *
 * - A read failure is reported by the caller as `authorityAvailable: false`
 *   and answers 503 RELEASE.AUTHORITY.UNAVAILABLE.
 * - No manifest, a manifest that is not ACTIVE, or one outside its signed
 *   window counts as "no active verified manifest" and answers
 *   404 RELEASE.OPERATION.DISABLED for every operation.
 * - The catalogue and the profile rows are separate inputs; a manifest alone
 *   never enables an operation.
 */

/** The fields of the stored manifest the admission decision needs. */
export interface ActiveReleaseManifest {
  readonly state: string;
  readonly enabled_operations: readonly string[];
  readonly not_before: Date;
  readonly not_after: Date;
}

export interface ReleaseTrustAdmissionInputs {
  /** The ACTIVE verified manifest of the runtime environment, or null. */
  readonly activeManifest: ActiveReleaseManifest | null;
  /** Operation ids of the operation catalogue (LB-09). */
  readonly catalogueOperations: Iterable<string>;
  /** Operation ids whose profile row is ENABLED. */
  readonly profileEnabledOperations: Iterable<string>;
  /** False when the registry or manifest store could not be read. */
  readonly authorityAvailable: boolean;
}

/** Inputs for a failed authority read: nothing is known, nothing is admitted. */
export const UNAVAILABLE_RELEASE_ADMISSION_INPUTS: ReleaseTrustAdmissionInputs =
  Object.freeze({
    activeManifest: null,
    catalogueOperations: Object.freeze([]) as readonly string[],
    profileEnabledOperations: Object.freeze([]) as readonly string[],
    authorityAvailable: false,
  });

/** True only for an ACTIVE manifest whose signed window contains `now`. */
export function isManifestInForce(
  manifest: ActiveReleaseManifest | null,
  now: Date,
): manifest is ActiveReleaseManifest {
  if (!manifest || manifest.state !== 'ACTIVE') return false;
  const at = now.getTime();
  const from = manifest.not_before.getTime();
  const until = manifest.not_after.getTime();
  if (Number.isNaN(at) || Number.isNaN(from) || Number.isNaN(until)) {
    return false;
  }
  return from <= at && at <= until;
}

export function buildReleaseAdmissionState(
  inputs: ReleaseTrustAdmissionInputs,
  now: Date,
): ReleaseAdmissionState {
  const manifest = inputs.activeManifest;
  return {
    authorityAvailable: inputs.authorityAvailable === true,
    manifestEnabledOperations: isManifestInForce(manifest, now)
      ? new Set(manifest.enabled_operations)
      : null,
    catalogueOperations: new Set(inputs.catalogueOperations),
    profileEnabledOperations: new Set(inputs.profileEnabledOperations),
  };
}

/** Decision for one operation from the inputs the caller read. */
export function admitReleaseOperation(
  operationId: string,
  inputs: ReleaseTrustAdmissionInputs,
  now: Date,
): ReleaseAdmissionDecision {
  return decideReleaseAdmission(
    operationId,
    buildReleaseAdmissionState(inputs, now),
  );
}
