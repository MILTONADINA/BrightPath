import { Injectable } from '@nestjs/common';
import type { ReleaseActivationState } from './release-activation-states';

/**
 * Ports the release-activation state machine depends on. Signature
 * verification, signer identities and quorum (LB-10-D10-1..8), artifact and
 * requirement RELEASE-READY evidence, and fresh re-enable validation are owner
 * decisions that are not accepted yet (ADR-007 is Proposed). Every default
 * implementation below therefore REJECTS, which makes every transition (and in
 * particular ENABLED) unreachable until an accepted implementation is bound.
 *
 * Binding a real implementation is a reviewed module change, never an
 * environment variable.
 */

export const RELEASE_AUTHORITY_VERIFIER = Symbol('RELEASE_AUTHORITY_VERIFIER');
export const RELEASE_READINESS_EVALUATOR = Symbol('RELEASE_READINESS_EVALUATOR');
export const RELEASE_REVALIDATION_EVALUATOR = Symbol(
  'RELEASE_REVALIDATION_EVALUATOR',
);

export interface ReleaseAuthorityRequest {
  profileId: string;
  manifestDigest: string;
  fromState: ReleaseActivationState;
  toState: ReleaseActivationState;
  /** Caller reference to the signed transition receipt/envelope. */
  receiptRef: string;
  actorId: string;
}

export type ReleaseAuthorityRejection =
  | 'AUTHORITY_UNACCEPTED'
  | 'AUTHORITY_MISSING'
  | 'AUTHORITY_EXPIRED'
  | 'AUTHORITY_REVOKED'
  | 'SIGNATURE_INVALID'
  | 'SIGNER_UNKNOWN'
  | 'QUORUM_NOT_MET'
  | 'WRONG_ARTIFACT_OR_ENVIRONMENT'
  | 'MANIFEST_INVALID'
  | 'REPLAY_OR_DOWNGRADE';

export interface VerifiedReleaseAuthority {
  ok: true;
  /** Signer identities that satisfied the quorum. */
  signers: string[];
  /** Monotonic manifest sequence from the signed manifest (anti-rollback). */
  manifestSequence: bigint;
  /** Signed manifest expiry; null only when the signed policy has none. */
  manifestExpiresAt: Date | null;
  /** Exact catalogue operation ids the signed manifest lists. */
  operations: string[];
  /** Signed anti-rollback authorization for staging an older sequence. */
  rollbackAuthorized: boolean;
}

export type ReleaseAuthorityVerdict =
  | VerifiedReleaseAuthority
  | { ok: false; reason: ReleaseAuthorityRejection };

export interface ReleaseAuthorityVerifier {
  verify(request: ReleaseAuthorityRequest): Promise<ReleaseAuthorityVerdict>;
}

export interface ReleaseReadinessVerdict {
  /** Every enabled requirement and the exact artifact are RELEASE-READY. */
  ready: boolean;
  /** Requirement ids (or 'ARTIFACT') that are not RELEASE-READY. */
  notReady: string[];
}

export interface ReleaseReadinessEvaluator {
  evaluate(profileId: string, manifestDigest: string): Promise<ReleaseReadinessVerdict>;
}

export type ReleaseRevalidationCheck =
  | 'DEPENDENCY'
  | 'AUTHORITY'
  | 'CONFIGURATION'
  | 'COMPATIBILITY'
  | 'HEALTH';

export const RELEASE_REVALIDATION_CHECKS: readonly ReleaseRevalidationCheck[] = [
  'DEPENDENCY',
  'AUTHORITY',
  'CONFIGURATION',
  'COMPATIBILITY',
  'HEALTH',
];

export interface ReleaseRevalidationVerdict {
  /** Checks that passed with FRESH evidence for this attempt. */
  passed: ReleaseRevalidationCheck[];
}

export interface ReleaseRevalidationEvaluator {
  revalidate(
    profileId: string,
    manifestDigest: string,
  ): Promise<ReleaseRevalidationVerdict>;
}

/** Default: LB-10 is not accepted, so no authority verifies. */
@Injectable()
export class DenyAllReleaseAuthorityVerifier implements ReleaseAuthorityVerifier {
  verify(): Promise<ReleaseAuthorityVerdict> {
    return Promise.resolve({ ok: false, reason: 'AUTHORITY_UNACCEPTED' });
  }
}

/** Default: no requirement or artifact is RELEASE-READY. */
@Injectable()
export class DenyAllReleaseReadinessEvaluator implements ReleaseReadinessEvaluator {
  evaluate(): Promise<ReleaseReadinessVerdict> {
    return Promise.resolve({ ready: false, notReady: ['ARTIFACT'] });
  }
}

/** Default: no fresh re-enable validation evidence exists. */
@Injectable()
export class DenyAllReleaseRevalidationEvaluator
  implements ReleaseRevalidationEvaluator
{
  revalidate(): Promise<ReleaseRevalidationVerdict> {
    return Promise.resolve({ passed: [] });
  }
}

/** Every one of the five fresh checks must pass; a partial pass fails. */
export function missingRevalidationChecks(
  verdict: ReleaseRevalidationVerdict,
): ReleaseRevalidationCheck[] {
  const passed = new Set(verdict.passed);
  return RELEASE_REVALIDATION_CHECKS.filter((check) => !passed.has(check));
}
