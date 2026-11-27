import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { claimNotFound } from './claim-event.helper';
import type {
  DomainChallenge,
  DomainProofObservation,
} from './domain-proof.port';
import type {
  TenancyLifecycleDomainClaimResponseDto,
  TenantDomainClaimState,
} from './dto/domain-claim.dto';

export interface TenantDomainClaimRow {
  id: string;
  tenant_id: string;
  domain: string;
  state: string;
  challenge_ref: string | null;
  challenge_issued_at: Date | null;
  challenge_expires_at: Date | null;
  proof_ref: string | null;
  verified_at: Date | null;
  removed_at: Date | null;
  version: number;
}

/**
 * One code for every refused proof: stale, replayed, swapped tenant, swapped
 * claim, absent, indeterminate and conflicting ownership. No details, so the
 * answer never reveals another tenant's claim.
 */
export function domainProofInvalid(): DomainException {
  return new DomainException(
    ErrorCode.DOMAIN_PROOF_INVALID,
    'The domain proof cannot bind this claim',
  );
}

/** O-36-3 / O-53-4: custom domains are not in release 1 (no provider bound). */
export function domainOperationDisabled(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled',
  );
}

export async function readOwnDomainClaim(
  tx: Prisma.TransactionClient,
  tenantId: string,
  claimId: string,
): Promise<TenantDomainClaimRow> {
  const row = await tx.tenant_domain_claims.findFirst({
    where: { id: claimId, tenant_id: tenantId },
  });
  if (!row) throw claimNotFound();
  return row;
}

export function projectDomainClaim(
  row: TenantDomainClaimRow,
): TenancyLifecycleDomainClaimResponseDto {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    domain: row.domain,
    state: row.state as TenantDomainClaimState,
    challenge_ref: row.state === 'pending' ? row.challenge_ref : null,
    challenge_expires_at:
      row.state === 'pending' ? row.challenge_expires_at : null,
    verified_at: row.verified_at,
    removed_at: row.removed_at,
    version: row.version,
  };
}

/**
 * The exact-challenge rule. Binding requires ALL of: the claim is pending;
 * the presented challenge is the outstanding one and unexpired; the provider
 * observed that same challenge, bound to this tenant and this claim, after it
 * was issued and before it expired; and the provider status is `proven`.
 */
export function assertObservationBinds(
  claim: TenantDomainClaimRow,
  presentedChallengeRef: string,
  observation: DomainProofObservation,
  now: Date,
): void {
  const issued = claim.challenge_issued_at?.getTime();
  const expires = claim.challenge_expires_at?.getTime();
  const observedAt = observation.observed_at.getTime();
  const binds =
    claim.state === 'pending' &&
    claim.challenge_ref !== null &&
    issued !== undefined &&
    expires !== undefined &&
    presentedChallengeRef === claim.challenge_ref &&
    now.getTime() < expires &&
    observation.status === 'proven' &&
    observation.challenge_ref === claim.challenge_ref &&
    observation.bound_tenant_id === claim.tenant_id &&
    observation.bound_claim_id === claim.id &&
    observedAt >= issued &&
    observedAt < expires &&
    observation.proof_ref.length > 0;
  if (!binds) throw domainProofInvalid();
}

/** Pre-provider check: the presented challenge must be the outstanding, unexpired one. */
export function assertChallengeOutstanding(
  claim: TenantDomainClaimRow,
  presentedChallengeRef: string,
  now: Date,
): void {
  const expires = claim.challenge_expires_at?.getTime();
  if (
    claim.state !== 'pending' ||
    claim.challenge_ref === null ||
    claim.challenge_ref !== presentedChallengeRef ||
    expires === undefined ||
    now.getTime() >= expires
  ) {
    throw domainProofInvalid();
  }
}

export async function casDomainClaim(
  tx: Prisma.TransactionClient,
  current: TenantDomainClaimRow,
  data: Prisma.tenant_domain_claimsUpdateManyMutationInput,
): Promise<boolean> {
  const won = await tx.tenant_domain_claims.updateMany({
    where: {
      id: current.id,
      tenant_id: current.tenant_id,
      state: current.state,
      version: current.version,
    },
    data: { ...data, version: { increment: 1 } },
  });
  return won.count === 1;
}

export function challengeData(challenge: DomainChallenge) {
  return {
    challenge_ref: challenge.challenge_ref,
    challenge_issued_at: challenge.issued_at,
    challenge_expires_at: challenge.expires_at,
  };
}

/** Store the first challenge of a fresh claim (no-op when one is already set). */
export async function storeFirstChallenge(
  tx: Prisma.TransactionClient,
  tenantId: string,
  claimId: string,
  challenge: DomainChallenge,
): Promise<TenancyLifecycleDomainClaimResponseDto> {
  const current = await readOwnDomainClaim(tx, tenantId, claimId);
  if (current.state === 'pending' && current.challenge_ref === null) {
    await casDomainClaim(tx, current, challengeData(challenge));
  }
  return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
}
