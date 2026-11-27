/**
 * Shared vocabulary for the NON-ACTIVATING release-recovery helpers of
 * feature 11 (`BP-RELEASE-RECOVERY-001`, FR-007, US-11.3).
 *
 * ADR-007 (signed operation-level release authority) is PROPOSED, not accepted.
 * Nothing in this directory holds key material, chooses a signature algorithm,
 * names a signer or can enable an operation. Every helper is a pure decision
 * function whose default answer is "no operation is executable".
 *
 * The activation state machine, the operation catalogue and the anti-rollback
 * store belong to feature 15 (Out of Scope here); these types only describe the
 * inputs the recovery obligations need from them.
 */

/** Runtime states of a profile manifest, exactly as ADR-007 section 5 lists them. */
export const RELEASE_PROFILE_RUNTIME_STATES = [
  'DISABLED',
  'STAGED',
  'ENABLED',
  'SUSPENDED',
  'REVOKED',
  'EXPIRED',
  'SUPERSEDED',
] as const;
export type ReleaseProfileRuntimeState =
  (typeof RELEASE_PROFILE_RUNTIME_STATES)[number];

/** Terminal for that manifest version; a terminal row is never resurrected. */
export const TERMINAL_RELEASE_PROFILE_STATES: readonly ReleaseProfileRuntimeState[] =
  Object.freeze(['REVOKED', 'EXPIRED', 'SUPERSEDED']);

/** ADR-007 section 5 state machine. Anything not listed is illegal. */
export const LEGAL_RELEASE_PROFILE_TRANSITIONS: Readonly<
  Record<ReleaseProfileRuntimeState, readonly ReleaseProfileRuntimeState[]>
> = Object.freeze({
  DISABLED: Object.freeze(['STAGED', 'REVOKED', 'EXPIRED', 'SUPERSEDED']),
  STAGED: Object.freeze([
    'ENABLED',
    'DISABLED',
    'REVOKED',
    'EXPIRED',
    'SUPERSEDED',
  ]),
  ENABLED: Object.freeze(['SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED']),
  SUSPENDED: Object.freeze(['ENABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED']),
  REVOKED: Object.freeze([]),
  EXPIRED: Object.freeze([]),
  SUPERSEDED: Object.freeze([]),
} as Record<ReleaseProfileRuntimeState, readonly ReleaseProfileRuntimeState[]>);

export function isReleaseProfileRuntimeState(
  value: unknown,
): value is ReleaseProfileRuntimeState {
  return (
    typeof value === 'string' &&
    (RELEASE_PROFILE_RUNTIME_STATES as readonly string[]).includes(value)
  );
}

export function isLegalReleaseProfileTransition(
  from: ReleaseProfileRuntimeState,
  to: ReleaseProfileRuntimeState,
): boolean {
  return LEGAL_RELEASE_PROFILE_TRANSITIONS[from].includes(to);
}

/**
 * The profile envelope as the recovery helpers see it. `signature_ref` is an
 * opaque reference: no helper here parses, verifies or produces a signature.
 */
export interface ReleaseProfileEnvelope {
  readonly profile_id: string;
  /** Monotonic sequence (ADR-007 section 4); a downgrade is a rollback attempt. */
  readonly sequence: number;
  readonly profile_schema_version: number;
  /** The one artifact manifest this profile references. */
  readonly artifact_digest: string;
  /** Digest of the build-time operation catalogue the profile was signed for. */
  readonly catalogue_digest: string;
  readonly effective_from: string;
  readonly expires_at: string;
  readonly state: ReleaseProfileRuntimeState;
  /** The complete enabled `catalogue_operation_id` set. */
  readonly operations: readonly string[];
  readonly signature_ref: string;
}

/** The deployed (or to-be-restored) artifact and its build-time catalogue. */
export interface ReleaseArtifactDescriptor {
  readonly artifact_digest: string;
  readonly catalogue_digest: string;
  readonly catalogue_operation_ids: readonly string[];
  /** Inclusive profile schema versions this artifact can read. */
  readonly supported_profile_schema_versions: {
    readonly min: number;
    readonly max: number;
  };
}

/**
 * Control-plane reachability as observed by the caller. Anything other than
 * `REACHABLE` is unhealthy: an unreachable or unknown control plane is never
 * treated as a healthy profile.
 */
export type ControlPlaneStatus = 'REACHABLE' | 'UNREACHABLE' | 'UNKNOWN';

/** Result of signature verification, produced only by an injected verifier. */
export type ProfileSignatureRefusal =
  | 'VERIFIER_NOT_CONFIGURED'
  | 'SIGNATURE_INVALID'
  | 'SIGNER_REVOKED_OR_UNAUTHORIZED'
  | 'QUORUM_INSUFFICIENT'
  | 'VERIFIER_ERROR';

export type ProfileSignatureVerdict =
  | { readonly valid: true; readonly verifier_ref: string }
  | { readonly valid: false; readonly reason: ProfileSignatureRefusal };

/** Metric names fixed by the feature spec (Observability & Operations). */
export const PROFILE_INVALID_OR_EXPIRED_TOTAL =
  'profile_invalid_or_expired_total' as const;
export const PROFILE_ROLLBACK_REFUSED_TOTAL =
  'profile_rollback_refused_total' as const;
export type ReleaseRecoveryMetricName =
  | typeof PROFILE_INVALID_OR_EXPIRED_TOTAL
  | typeof PROFILE_ROLLBACK_REFUSED_TOTAL;

/** The honest user-visible state while a profile exposes no operation. */
export const SERVICE_PAUSED_USER_STATE = 'SERVICE_PAUSED' as const;

/** Frozen, de-duplicated, sorted copy of an operation id list. */
export function freezeOperationSet(
  operations: Iterable<string>,
): readonly string[] {
  return Object.freeze([...new Set(operations)].sort());
}

export const NO_EXECUTABLE_OPERATIONS: readonly string[] = Object.freeze([]);

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Parses an ISO instant; returns null for anything that is not a real instant. */
export function parseInstant(value: unknown): number | null {
  if (!isNonEmptyString(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

/** True when every member of `candidate` is in `superset`. */
export function isOperationSubset(
  candidate: readonly string[],
  superset: readonly string[],
): boolean {
  const allowed = new Set(superset);
  return candidate.every((operation) => allowed.has(operation));
}

/**
 * Injected signature verifier. No implementation here holds key material,
 * chooses an algorithm or names a signer (ADR-007 owner decisions pending).
 */
export type ProfileSignatureVerifier = (
  envelope: ReleaseProfileEnvelope,
) => ProfileSignatureVerdict;

/** The only verifier this directory ships: it never accepts anything. */
export const VERIFIER_NOT_CONFIGURED: ProfileSignatureVerifier = Object.freeze(
  (): ProfileSignatureVerdict =>
    Object.freeze({ valid: false, reason: 'VERIFIER_NOT_CONFIGURED' as const }),
);

/** Calls a verifier defensively: a throw or an odd shape is a refusal. */
export function runSignatureVerifier(
  verifier: ProfileSignatureVerifier | undefined,
  envelope: ReleaseProfileEnvelope,
): ProfileSignatureVerdict {
  const verify = verifier ?? VERIFIER_NOT_CONFIGURED;
  try {
    const verdict = verify(envelope) as unknown;
    if (
      typeof verdict === 'object' &&
      verdict !== null &&
      (verdict as { valid?: unknown }).valid === true &&
      isNonEmptyString((verdict as { verifier_ref?: unknown }).verifier_ref)
    ) {
      return verdict as ProfileSignatureVerdict;
    }
    if (
      typeof verdict === 'object' &&
      verdict !== null &&
      (verdict as { valid?: unknown }).valid === false
    ) {
      return verdict as ProfileSignatureVerdict;
    }
    return { valid: false, reason: 'VERIFIER_ERROR' };
  } catch {
    return { valid: false, reason: 'VERIFIER_ERROR' };
  }
}

/**
 * What the caller observed from the control plane. `anti_rollback_high_water_mark`
 * is the durable committed sequence for this profile id (feature 15 owns the
 * store); null means it could not be read and is never treated as zero.
 */
export interface ReleaseControlPlaneObservation {
  readonly status: ControlPlaneStatus;
  readonly anti_rollback_high_water_mark: number | null;
}

/** An artifact plus the one profile that is meant to run on it. */
export interface ReleaseArtifactProfilePair {
  readonly artifact: ReleaseArtifactDescriptor;
  readonly profile: ReleaseProfileEnvelope;
}

/** Shape check for an envelope that arrived as untrusted data. */
export function isWellFormedEnvelope(
  value: unknown,
): value is ReleaseProfileEnvelope {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    isNonEmptyString(e.profile_id) &&
    Number.isSafeInteger(e.sequence) &&
    (e.sequence as number) >= 0 &&
    Number.isSafeInteger(e.profile_schema_version) &&
    isNonEmptyString(e.artifact_digest) &&
    isNonEmptyString(e.catalogue_digest) &&
    parseInstant(e.effective_from) !== null &&
    parseInstant(e.expires_at) !== null &&
    isReleaseProfileRuntimeState(e.state) &&
    Array.isArray(e.operations) &&
    e.operations.every(isNonEmptyString) &&
    isNonEmptyString(e.signature_ref)
  );
}

/** Shape check for an artifact descriptor that arrived as untrusted data. */
export function isWellFormedArtifact(
  value: unknown,
): value is ReleaseArtifactDescriptor {
  if (typeof value !== 'object' || value === null) return false;
  const a = value as Record<string, unknown>;
  const range = a.supported_profile_schema_versions as
    Record<string, unknown> | undefined;
  return (
    isNonEmptyString(a.artifact_digest) &&
    isNonEmptyString(a.catalogue_digest) &&
    Array.isArray(a.catalogue_operation_ids) &&
    a.catalogue_operation_ids.every(isNonEmptyString) &&
    typeof range === 'object' &&
    range !== null &&
    Number.isSafeInteger(range.min) &&
    Number.isSafeInteger(range.max) &&
    (range.min as number) <= (range.max as number)
  );
}

/**
 * Compatibility of one artifact/profile pair, independent of signatures and
 * time. Returns the first refusal or null when the pair is compatible.
 */
export type PairCompatibilityRefusal =
  | 'ARTIFACT_DIGEST_MISMATCH'
  | 'CATALOGUE_DIGEST_MISMATCH'
  | 'PROFILE_SCHEMA_INCOMPATIBLE'
  | 'PROFILE_OPERATIONS_OUTSIDE_CATALOGUE';

export function checkPairCompatibility(
  artifact: ReleaseArtifactDescriptor,
  profile: ReleaseProfileEnvelope,
): PairCompatibilityRefusal | null {
  if (profile.artifact_digest !== artifact.artifact_digest) {
    return 'ARTIFACT_DIGEST_MISMATCH';
  }
  if (profile.catalogue_digest !== artifact.catalogue_digest) {
    return 'CATALOGUE_DIGEST_MISMATCH';
  }
  const { min, max } = artifact.supported_profile_schema_versions;
  if (
    profile.profile_schema_version < min ||
    profile.profile_schema_version > max
  ) {
    return 'PROFILE_SCHEMA_INCOMPATIBLE';
  }
  if (
    !isOperationSubset(profile.operations, artifact.catalogue_operation_ids)
  ) {
    return 'PROFILE_OPERATIONS_OUTSIDE_CATALOGUE';
  }
  return null;
}
