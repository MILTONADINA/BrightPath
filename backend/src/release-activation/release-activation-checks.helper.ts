import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  allowedNextReleaseActivationStates,
  isAllowedReleaseActivationTransition,
  type ReleaseActivationState,
} from './release-activation-states';
import {
  missingRevalidationChecks,
  type ReleaseAuthorityVerdict,
  type ReleaseReadinessEvaluator,
  type ReleaseRevalidationEvaluator,
  type VerifiedReleaseAuthority,
} from './release-activation-ports';

/** States that leave a manifest version unable to serve; always allowed to expire into. */
const RETIRING_STATES: ReadonlySet<ReleaseActivationState> = new Set([
  'REVOKED',
  'EXPIRED',
  'SUPERSEDED',
  'SUSPENDED',
  'DISABLED',
]);

export function assertAllowedEdge(
  from: ReleaseActivationState,
  to: ReleaseActivationState,
): void {
  if (!isAllowedReleaseActivationTransition(from, to)) {
    throw new DomainException(
      ErrorCode.RELEASE_ACTIVATION_FORBIDDEN_EDGE,
      'This activation transition is not allowed from the committed state.',
      {
        from_state: from,
        to_state: to,
        allowed_next_states: [...allowedNextReleaseActivationStates(from)],
      },
    );
  }
}

/**
 * Missing, expired, invalidly signed or rolled-back authority fails closed.
 * An expired manifest may still be moved to a retiring state (so it can be
 * expired, revoked or superseded) but never staged or enabled.
 */
export function assertVerifiedAuthority(
  verdict: ReleaseAuthorityVerdict,
  to: ReleaseActivationState,
  now: Date,
): VerifiedReleaseAuthority {
  if (!verdict.ok) {
    throw new DomainException(
      ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
      'Release authority could not be verified.',
      { reason: verdict.reason },
    );
  }
  const expired =
    verdict.manifestExpiresAt !== null &&
    verdict.manifestExpiresAt.getTime() <= now.getTime();
  if (expired && !RETIRING_STATES.has(to)) {
    throw new DomainException(
      ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
      'The signed manifest has expired.',
      { reason: 'AUTHORITY_EXPIRED' },
    );
  }
  if (verdict.signers.length === 0) {
    throw new DomainException(
      ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
      'Release authority carries no signer identity.',
      { reason: 'QUORUM_NOT_MET' },
    );
  }
  return verdict;
}

/**
 * Anti-rollback: staging a manifest whose signed sequence is not newer than
 * every other version this profile has held requires a signed rollback
 * authorization. A terminal row is never revived (its edges are empty).
 */
export async function assertNoUnauthorizedRollback(
  prisma: PrismaService,
  profileId: string,
  manifestDigest: string,
  authority: VerifiedReleaseAuthority,
): Promise<void> {
  const newest = await prisma.release_activations.findFirst({
    where: { profile_id: profileId, manifest_digest: { not: manifestDigest } },
    orderBy: { manifest_sequence: 'desc' },
    select: { manifest_sequence: true },
  });
  if (!newest) return;
  if (authority.manifestSequence > newest.manifest_sequence) return;
  if (authority.rollbackAuthorized) return;
  throw new DomainException(
    ErrorCode.RELEASE_ACTIVATION_ROLLBACK_DENIED,
    'Staging an older manifest requires signed anti-rollback authorization.',
  );
}

/** At most one serving (ENABLED or SUSPENDED) manifest version per profile. */
export async function assertNoOtherServingVersion(
  prisma: PrismaService,
  profileId: string,
  manifestDigest: string,
): Promise<void> {
  const other = await prisma.release_activations.findFirst({
    where: {
      profile_id: profileId,
      manifest_digest: { not: manifestDigest },
      state: { in: ['ENABLED', 'SUSPENDED'] },
    },
    select: { id: true },
  });
  if (other) {
    throw new DomainException(
      ErrorCode.RELEASE_ACTIVATION_STATE_CONFLICT,
      'Another manifest version is serving this profile; supersede it first.',
    );
  }
}

/**
 * ENABLED requires every enabled requirement and the exact artifact to be
 * RELEASE-READY; re-enabling from SUSPENDED also requires fresh dependency,
 * authority, configuration, compatibility and health validation.
 */
export async function assertEnableGates(
  readiness: ReleaseReadinessEvaluator,
  revalidation: ReleaseRevalidationEvaluator,
  profileId: string,
  manifestDigest: string,
  from: ReleaseActivationState,
): Promise<void> {
  const ready = await readiness.evaluate(profileId, manifestDigest);
  if (!ready.ready || ready.notReady.length > 0) {
    throw new DomainException(
      ErrorCode.RELEASE_ACTIVATION_NOT_READY,
      'Not every enabled requirement and the artifact are RELEASE-READY.',
      { not_ready: ready.notReady.slice(0, 50) },
    );
  }
  if (from !== 'SUSPENDED') return;
  const missing = missingRevalidationChecks(
    await revalidation.revalidate(profileId, manifestDigest),
  );
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.RELEASE_ACTIVATION_REVALIDATION_FAILED,
      'Re-enabling requires fresh validation evidence.',
      { missing_checks: missing },
    );
  }
}

/** Codes recorded as typed failures (receipts with outcome REJECTED). */
export const RECORDED_RELEASE_FAILURE_CODES: ReadonlySet<string> =
  new Set<string>([
    ErrorCode.RELEASE_ACTIVATION_FORBIDDEN_EDGE,
    ErrorCode.RELEASE_ACTIVATION_STATE_CONFLICT,
    ErrorCode.RELEASE_ACTIVATION_NOT_READY,
    ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
    ErrorCode.RELEASE_ACTIVATION_ROLLBACK_DENIED,
    ErrorCode.RELEASE_ACTIVATION_REVALIDATION_FAILED,
  ]);
