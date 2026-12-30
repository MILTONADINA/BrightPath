/**
 * Feature 39 runtime trust inputs for release control (FR-004, FR-011,
 * FR-013). These are the ONLY places the service obtains its boot policy,
 * key registry and artifact identity, and every one of them fails closed:
 *
 * - ADR-007 is Proposed and TRUST-R1/R2 (boot-root and release-approver keys)
 *   are owner acts that do not exist yet, so there is no approved boot policy
 *   and the trusted key registry is empty. Activation therefore cannot pass.
 * - None of these values is read from the manifest, the request or an
 *   environment switch: a manifest never chooses its own root (FR-006) and an
 *   environment-sourced policy is circular trust (release-tcb.helper.ts).
 *
 * When the owner receipts exist, this file is the single seam that changes.
 */
import { createHash } from 'crypto';
import type { BootPolicy, TcbObservation } from '../common/release-tcb.helper';
import type { RegistryKey } from '../common/release-manifest-validation.helper';
import { stableStringify } from '../common/release-manifest-validation.helper';

/** No approved root exists until TRUST-R1/R2 (spec open question 1). */
export function loadApprovedBootPolicy(): BootPolicy | null {
  return null;
}

/** Trusted key registry; empty until the owner signs the key receipts. */
export function loadTrustedKeyRegistry(): ReadonlyMap<string, RegistryKey> {
  return new Map();
}

/**
 * Required requirement ids of the approved release set (PROFILE-R1). No set
 * is approved, so a sentinel that no manifest can satisfy is required: an
 * empty list would silently pass MISSING_REQUIREMENT once keys exist.
 */
export function requiredReleaseRequirementIds(): readonly string[] {
  return ['PROFILE-R1-APPROVED-RELEASE-SET-UNAVAILABLE'];
}

/**
 * Revoked release authorities; null while no authority-revocation source
 * exists, which the caller treats as "every presented authority revoked".
 */
export function loadRevokedAuthorities(): ReadonlySet<string> | null {
  return null;
}

/** Production admission needs the accepted ADR and owner receipts (FR-004). */
export const PRODUCTION_ADMISSION_ACCEPTED = false;

/** Required signer quorum (ADR-007-A5 single-signer rule is owner-gated). */
export const RELEASE_SIGNER_QUORUM = 1;

/** Exact artifact identity; unknown until the content-addressed build exists. */
export function currentArtifactIdentity(): {
  artifact_digest: string;
  catalogue_digest: string;
  environment: string;
} {
  return {
    artifact_digest: 'unknown',
    catalogue_digest: 'unknown',
    environment: 'unknown',
  };
}

/** Without an approved policy there is nothing to observe; report all absent. */
export function observeTcb(): TcbObservation {
  return {
    components: [],
    clock_skew_ms: null,
    local_disable_policy_digest: null,
  };
}

/** No signature verifier exists without trusted keys; every check fails. */
export function verifyWithTrustedRegistry(): boolean {
  return false;
}

/** Deterministic request digest binding an intent to its content. */
export function releaseRequestDigest(action: string, body: unknown): string {
  return createHash('sha256')
    .update(`${action}:${stableStringify(body)}`)
    .digest('hex');
}
